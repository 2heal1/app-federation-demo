'use client';

import React, { useEffect, useState } from 'react';
import { ReactRemote } from '@modern-js/runtime/mf';

export interface DemoControlState {
  productVersion: 'v1' | 'v2';
  delayMs: number;
  cacheEpoch: number;
}

interface SpeedCompareResult {
  hostColo: string;
  edgeRsc: {
    version: 'v1' | 'v2';
    producerColo: string;
    cache: string;
    durMs: number;
    frames: number;
  };
  centerNode: {
    region: string;
    durMs: number;
    status: number;
  };
}

declare global {
  interface Window {
    __MF_REACT_AUDIT__?: Record<string, { reactRef: unknown; version: string }>;
  }
}

const CATEGORIES = ['all', 'clothing', 'electronics', 'sports'] as const;

const COLO_CITY: Record<string, string> = {
  SIN: 'Singapore',
  HKG: 'Hong Kong',
  NRT: 'Tokyo',
  KIX: 'Osaka',
  ICN: 'Seoul',
  TPE: 'Taipei',
  SJC: 'San Jose',
  LAX: 'Los Angeles',
  SEA: 'Seattle',
  IAD: 'Virginia (US-East)',
  EWR: 'Newark',
  LHR: 'London',
  FRA: 'Frankfurt',
  AMS: 'Amsterdam',
  CDG: 'Paris',
  SYD: 'Sydney',
  DFW: 'Dallas',
  ORD: 'Chicago',
  ATL: 'Atlanta',
};

function formatEdgeNode(colo: string): string {
  const city = COLO_CITY[colo.toUpperCase()];
  return city ? `${colo} · ${city}` : colo;
}

export function ControlPlaneAndProductSlot({
  initialState,
  hostColo,
  classicHostOrigin,
}: {
  initialState: DemoControlState;
  hostColo: string;
  classicHostOrigin: string;
}) {
  const [state, setState] = useState<DemoControlState>(initialState);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState<string>('all');
  const [showSeams, setShowSeams] = useState(true);
  const [reactCheck, setReactCheck] = useState<string>('Checking shared React...');
  const [serverRenderMs, setServerRenderMs] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [compareResult, setCompareResult] = useState<SpeedCompareResult | null>(
    null,
  );

  useEffect(() => {
    window.__MF_REACT_AUDIT__ ||= {};
    window.__MF_REACT_AUDIT__.rsc_playground_host = {
      reactRef: React,
      version: React.version,
    };
    const nav = performance.getEntriesByType(
      'navigation',
    )[0] as PerformanceNavigationTiming & {
      serverTiming?: Array<{ name: string; duration: number; description?: string }>;
    };
    const edgeTiming = nav?.serverTiming?.find(t => t.name === 'edge-rsc-host');
    if (edgeTiming) {
      setServerRenderMs(`${edgeTiming.duration.toFixed(1)} ms`);
    }

    const timer = window.setInterval(() => {
      const audit = window.__MF_REACT_AUDIT__ || {};
      const key = `rsc_products_${initialState.productVersion}`;
      const prod = audit[key];
      if (prod) {
        const same = prod.reactRef === React;
        setReactCheck(
          same
            ? `✓ Shared React ${React.version} singleton (Host === RSC Service)`
            : `Isolated React (${React.version} vs ${prod.version})`,
        );
        window.clearInterval(timer);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [initialState.productVersion]);

  async function updateControlState(
    patch: Partial<DemoControlState>,
    message: string,
  ) {
    setSaving(true);
    setSavedNotice(null);
    try {
      const res = await fetch('/_control/state', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = (await res.json()) as DemoControlState;
      setState(next);
      setSavedNotice(message);
    } catch (err) {
      setSavedNotice(
        `Failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setSaving(false);
    }
  }

  async function runEdgeVsCenterTest() {
    setComparing(true);
    try {
      const res = await fetch('/_edge/compare');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as SpeedCompareResult;
      setCompareResult(data);
    } catch (err) {
      setSavedNotice(
        `Speed test failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setComparing(false);
    }
  }

  const activeRemoteId =
    initialState.productVersion === 'v2'
      ? 'rsc_products_v2/ProductList'
      : 'rsc_products_v1/ProductList';

  const hasPendingReload =
    state.productVersion !== initialState.productVersion ||
    state.delayMs !== initialState.delayMs ||
    state.cacheEpoch !== initialState.cacheEpoch;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Live Edge Control Plane */}
      <section
        data-testid="control-plane"
        style={{
          borderRadius: '12px',
          padding: '16px 18px',
          background: '#111114',
          border: '1px solid #27272a',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: '#f4f4f5',
                fontFamily: 'monospace',
              }}
            >
              Edge RSC Control Plane
            </span>
            <span
              data-testid="edge-node-badge"
              style={{
                fontSize: '11px',
                padding: '2px 8px',
                borderRadius: '999px',
                background: 'rgba(16, 185, 129, 0.14)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                color: '#6ee7b7',
                fontFamily: 'monospace',
              }}
            >
              Edge Node: {formatEdgeNode(hostColo)} · 0-hop Service Binding
            </span>
            {serverRenderMs ? (
              <span
                data-testid="server-timing-badge"
                style={{
                  fontSize: '11px',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: 'rgba(59, 130, 246, 0.14)',
                  border: '1px solid rgba(59, 130, 246, 0.35)',
                  color: '#93c5fd',
                  fontFamily: 'monospace',
                }}
              >
                Edge Render: {serverRenderMs}
              </span>
            ) : null}
          </div>
          <span
            data-testid="react-singleton-badge"
            style={{
              fontSize: '11px',
              color: '#a1a1aa',
              fontFamily: 'monospace',
            }}
          >
            {reactCheck}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          {/* ProductList RSC Version Switch */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 8px',
              borderRadius: '8px',
              background: '#09090b',
              border: '1px solid #27272a',
            }}
          >
            <span style={{ fontSize: '11px', color: '#a1a1aa', fontFamily: 'monospace' }}>
              ProductList (RSC):
            </span>
            {(['v1', 'v2'] as const).map(ver => {
              const active = state.productVersion === ver;
              return (
                <button
                  key={ver}
                  type="button"
                  disabled={saving}
                  data-testid={`switch-product-${ver}`}
                  onClick={() =>
                    updateControlState(
                      { productVersion: ver },
                      `Switched ProductList RSC to ${ver} — refresh page to hot-swap without redeploying Host!`,
                    )
                  }
                  style={{
                    border: active
                      ? ver === 'v2'
                        ? '1px solid #22d3ee'
                        : '1px solid #e4e4e7'
                      : '1px solid #27272a',
                    background: active
                      ? ver === 'v2'
                        ? 'rgba(6, 182, 212, 0.24)'
                        : '#27272a'
                      : 'transparent',
                    color: active ? '#ffffff' : '#71717a',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontSize: '11px',
                    fontWeight: 600,
                    fontFamily: 'monospace',
                    cursor: 'pointer',
                  }}
                >
                  {ver}
                </button>
              );
            })}
          </div>

          {/* Optional 1s Delay Toggle (defaults to 0ms) */}
          <button
            type="button"
            disabled={saving}
            data-testid="toggle-delay"
            onClick={() => {
              const nextDelay = state.delayMs > 0 ? 0 : 1000;
              updateControlState(
                { delayMs: nextDelay },
                nextDelay > 0
                  ? 'Enabled 1s simulated DB latency (like vinext) — refresh twice to compare Miss vs Edge Cache Hit.'
                  : 'Restored 0ms real-speed mode — refresh to apply.',
              );
            }}
            style={{
              border: state.delayMs > 0 ? '1px solid #a855f7' : '1px solid #27272a',
              background:
                state.delayMs > 0 ? 'rgba(168, 85, 247, 0.18)' : '#09090b',
              color: state.delayMs > 0 ? '#e9d5ff' : '#a1a1aa',
              borderRadius: '8px',
              padding: '6px 10px',
              fontSize: '11px',
              fontFamily: 'monospace',
              cursor: 'pointer',
            }}
          >
            Slow DB: {state.delayMs > 0 ? '1000ms' : '0ms (Real)'}
          </button>

          {/* Clear Edge Cache */}
          <button
            type="button"
            disabled={saving}
            data-testid="clear-cache"
            onClick={() =>
              updateControlState(
                { cacheEpoch: state.cacheEpoch + 1 },
                `Cache epoch bumped to #${state.cacheEpoch + 1} — next refresh forces a fresh RSC render.`,
              )
            }
            style={{
              border: '1px solid #27272a',
              background: '#09090b',
              color: '#a1a1aa',
              borderRadius: '8px',
              padding: '6px 10px',
              fontSize: '11px',
              fontFamily: 'monospace',
              cursor: 'pointer',
            }}
          >
            Bust Cache (#{state.cacheEpoch})
          </button>

          {/* Live Edge vs Center Speed Test */}
          <button
            type="button"
            disabled={comparing}
            data-testid="run-edge-compare"
            onClick={runEdgeVsCenterTest}
            style={{
              border: '1px solid rgba(16, 185, 129, 0.45)',
              background: 'rgba(16, 185, 129, 0.12)',
              color: '#6ee7b7',
              borderRadius: '8px',
              padding: '6px 10px',
              fontSize: '11px',
              fontWeight: 600,
              fontFamily: 'monospace',
              cursor: 'pointer',
            }}
          >
            {comparing ? 'Measuring...' : '⚡ Edge vs Center Speed Test'}
          </button>

          {/* Show Seams */}
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '11px',
              color: '#a1a1aa',
              fontFamily: 'monospace',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={showSeams}
              onChange={e => setShowSeams(e.target.checked)}
            />
            Show Seams
          </label>

          {/* Refresh CTA */}
          <button
            type="button"
            data-testid="reload-page"
            onClick={() => window.location.reload()}
            style={{
              marginLeft: 'auto',
              border: hasPendingReload
                ? '1px solid #22d3ee'
                : '1px solid #3f3f46',
              background: hasPendingReload
                ? 'linear-gradient(135deg, #0891b2, #059669)'
                : '#18181b',
              color: '#ffffff',
              borderRadius: '8px',
              padding: '6px 14px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {hasPendingReload ? '↻ Refresh to Apply New Version' : '↻ Refresh Page'}
          </button>
        </div>

        {compareResult ? (
          <div
            data-testid="edge-compare-result"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '10px',
              padding: '10px 12px',
              borderRadius: '8px',
              background: '#09090b',
              border: '1px solid #27272a',
              fontFamily: 'monospace',
              fontSize: '12px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <span style={{ color: '#6ee7b7', fontWeight: 700 }}>
                Same-Node Edge RSC (0-hop Service Binding)
              </span>
              <span style={{ color: '#f4f4f5' }}>
                <strong>{compareResult.edgeRsc.durMs} ms</strong> · Host{' '}
                {compareResult.hostColo} === Producer {compareResult.edgeRsc.producerColo} ·{' '}
                {compareResult.edgeRsc.version} ({compareResult.edgeRsc.cache})
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <span style={{ color: '#fca5a5', fontWeight: 700 }}>
                Central Region Node SSR (Vercel Cross-Ocean)
              </span>
              <span style={{ color: '#d4d4d8' }}>
                <strong>{compareResult.centerNode.durMs} ms</strong> · routed via{' '}
                {compareResult.centerNode.region} (
                {compareResult.edgeRsc.durMs > 0
                  ? `${Math.max(1, Math.round(compareResult.centerNode.durMs / Math.max(compareResult.edgeRsc.durMs, 0.5)))}× slower`
                  : 'cross-region'}
                )
              </span>
            </div>
          </div>
        ) : null}

        {savedNotice ? (
          <div
            data-testid="control-notice"
            style={{
              fontSize: '12px',
              color: '#67e8f9',
              background: 'rgba(8, 51, 68, 0.35)',
              border: '1px solid rgba(34, 211, 238, 0.3)',
              borderRadius: '8px',
              padding: '8px 12px',
              fontFamily: 'monospace',
            }}
          >
            {savedNotice}
          </div>
        ) : null}
      </section>

      {/* Client-side Flight-only category switcher */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '11px',
              color: '#71717a',
              fontFamily: 'monospace',
            }}
          >
            In-place RSC Flight Filter (acceptMode=&quot;flight&quot;):
          </span>
          {CATEGORIES.map(cat => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                data-testid={`flight-filter-${cat}`}
                onClick={() => setCategory(cat)}
                style={{
                  border: active ? '1px solid #3b82f6' : '1px solid #27272a',
                  background: active ? 'rgba(59, 130, 246, 0.2)' : '#111113',
                  color: active ? '#bfdbfe' : '#a1a1aa',
                  borderRadius: '999px',
                  padding: '4px 12px',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
        <a
          href={`${classicHostOrigin}/?sync=1`}
          style={{
            fontSize: '12px',
            color: '#67e8f9',
            textDecoration: 'none',
            fontFamily: 'monospace',
          }}
        >
          Open Non-RSC Host (Same RSC Service &amp; KV State) →
        </a>
      </div>

      {/* Remote RSC Service App rendered inside RSC Host */}
      <ReactRemote
        id={activeRemoteId}
        props={{
          category,
          delayMs: initialState.delayMs,
          cacheEpoch: initialState.cacheEpoch,
          showSeams,
        }}
      />
    </div>
  );
}
