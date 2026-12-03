import React, { useEffect, useState } from 'react';
import { useLoaderData } from '@modern-js/runtime/router';
import { ReactRemote } from '@modern-js/runtime/mf';
import type { ClassicHostLoaderData } from './page.data';

const RSC_HOST_ORIGIN =
  process.env.DEMO_RSC_HOST_ORIGIN ||
  'https://app-federation-rsc-host.hanric-zhang.workers.dev';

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

export default function NonRscHostPage() {
  const initial = useLoaderData() as ClassicHostLoaderData;
  const [state, setState] = useState({
    productVersion: initial.productVersion,
    delayMs: initial.delayMs,
    cacheEpoch: initial.cacheEpoch,
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('all');
  const [showSeams, setShowSeams] = useState(true);
  const [mountDeferredRsc, setMountDeferredRsc] = useState(false);
  const [serverRenderMs, setServerRenderMs] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [compareResult, setCompareResult] = useState<SpeedCompareResult | null>(
    null,
  );
  const [reactAudit, setReactAudit] = useState<string>(
    'Checking shared React 19 singleton...',
  );

  useEffect(() => {
    window.__MF_REACT_AUDIT__ ||= {};
    window.__MF_REACT_AUDIT__.classic_mixed_host = {
      reactRef: React,
      version: React.version,
    };
    const nav = performance.getEntriesByType(
      'navigation',
    )[0] as PerformanceNavigationTiming & {
      serverTiming?: Array<{ name: string; duration: number; description?: string }>;
    };
    const edgeTiming = nav?.serverTiming?.find(
      t => t.name === 'edge-classic-host',
    );
    if (edgeTiming) {
      setServerRenderMs(`${edgeTiming.duration.toFixed(1)} ms`);
    }

    const timer = window.setInterval(() => {
      const audit = window.__MF_REACT_AUDIT__ || {};
      const rscEntry = audit[`rsc_products_${initial.productVersion}`];
      if (rscEntry) {
        const same = rscEntry.reactRef === React;
        setReactAudit(
          same
            ? `✓ Shared React ${React.version} Singleton (Non-RSC Host === RSC Service)`
            : `Isolated React (${React.version} vs ${rscEntry.version})`,
        );
        window.clearInterval(timer);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [initial.productVersion]);

  async function updateControl(
    patch: Partial<typeof state>,
    message: string,
  ) {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/_control/state', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = await res.json();
      setState(next);
      setNotice(message);
    } catch (err) {
      setNotice(`Failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  async function runEdgeVsCenterTest() {
    setComparing(true);
    try {
      const res = await fetch('/_edge/compare');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setCompareResult((await res.json()) as SpeedCompareResult);
    } catch (err) {
      setNotice(
        `Speed test failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setComparing(false);
    }
  }

  const productRemoteId =
    initial.productVersion === 'v2'
      ? 'rsc_products_v2/ProductList'
      : 'rsc_products_v1/ProductList';

  const hasPendingReload =
    state.productVersion !== initial.productVersion ||
    state.delayMs !== initial.delayMs ||
    state.cacheEpoch !== initial.cacheEpoch;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#09090b',
        color: '#f4f4f5',
        fontFamily:
          'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        display: 'grid',
        gridTemplateColumns: '250px minmax(0, 1fr)',
      }}
    >
      {/* Sidebar */}
      <aside
        style={{
          borderRight: '1px solid #1f1f23',
          padding: '22px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
          background: '#0b0b0e',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #f59e0b, #06b6d4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: '13px',
              color: '#09090b',
            }}
          >
            MF
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#f4f4f5' }}>
              Non-RSC Edge Host
            </div>
            <div style={{ fontSize: '11px', color: '#71717a', fontFamily: 'monospace' }}>
              server.rsc: false → RSC
            </div>
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            style={{
              fontSize: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: '#71717a',
              marginBottom: '4px',
              fontFamily: 'monospace',
            }}
          >
            Edge Hosts (Shared KV)
          </div>
          <a
            href={`${RSC_HOST_ORIGIN}/cached-components?sync=1`}
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              color: '#a1a1aa',
              textDecoration: 'none',
              fontSize: '13px',
            }}
          >
            /cached-components (RSC Host) ↗
          </a>
          <a
            href="/"
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              background: '#18181b',
              border: '1px solid #27272a',
              color: '#f4f4f5',
              textDecoration: 'none',
              fontSize: '13px',
              fontWeight: 500,
            }}
          >
            Non-RSC Host → RSC Service
          </a>
        </nav>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            style={{
              fontSize: '10px',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: '#71717a',
              marginBottom: '4px',
              fontFamily: 'monospace',
            }}
          >
            Reference Benchmark
          </div>
          <a
            href="https://app-router-playground.vinext.workers.dev/cached-components"
            target="_blank"
            rel="noreferrer"
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              color: '#71717a',
              textDecoration: 'none',
              fontSize: '12px',
              fontFamily: 'monospace',
            }}
          >
            vinext /cached-components ↗
          </a>
        </nav>

        <div
          style={{
            marginTop: 'auto',
            borderRadius: '10px',
            padding: '12px',
            background: '#111114',
            border: '1px solid #1f1f23',
            fontSize: '11px',
            lineHeight: 1.55,
            color: '#a1a1aa',
          }}
        >
          <div style={{ color: '#e4e4e7', fontWeight: 600, marginBottom: '4px' }}>
            Zero RSC Lock-In
          </div>
          This Host does <strong>NOT</strong> enable{' '}
          <code style={{ color: '#fcd34d' }}>server.rsc</code> and does{' '}
          <strong>NOT</strong> install{' '}
          <code style={{ color: '#fcd34d' }}>react-server-dom-rspack</code>.
          Existing non-RSC apps can consume remote Edge RSC Service Apps
          incrementally with one shared React 19 runtime.
        </div>
      </aside>

      {/* Main Content */}
      <main
        style={{
          padding: '24px 32px 56px',
          maxWidth: '1120px',
          width: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            padding: '10px 14px',
            borderRadius: '10px',
            background: '#111114',
            border: '1px solid #1f1f23',
            fontFamily: 'monospace',
            fontSize: '12px',
            color: '#a1a1aa',
          }}
        >
          <div>
            <span style={{ color: '#52525b' }}>edge://</span>
            <span style={{ color: '#e4e4e7' }}>app-federation-classic-host</span>
            <span style={{ color: '#52525b' }}>/</span>
            <span style={{ color: '#fcd34d' }}>non-rsc-host</span>
          </div>
          <span data-testid="react-singleton-badge" style={{ color: '#6ee7b7' }}>
            {reactAudit}
          </span>
        </div>

        {/* Shared Control Plane */}
        <section
          data-testid="classic-control-plane"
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
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '12px', fontFamily: 'monospace', textTransform: 'uppercase' }}>
                Edge RSC Control Plane
              </strong>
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
                Edge Node: {formatEdgeNode(initial.hostColo)} · server.rsc: false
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
            <a
              href={`${RSC_HOST_ORIGIN}/cached-components?sync=1`}
              style={{
                fontSize: '12px',
                color: '#67e8f9',
                textDecoration: 'none',
                fontFamily: 'monospace',
              }}
            >
              Open RSC Host (/cached-components) →
            </a>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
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
                    data-testid={`classic-switch-product-${ver}`}
                    onClick={() =>
                      updateControl(
                        { productVersion: ver },
                        `Switched ProductList RSC to ${ver} — refresh page to hot-swap!`,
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

            <button
              type="button"
              disabled={saving}
              data-testid="classic-toggle-delay"
              onClick={() => {
                const nextDelay = state.delayMs > 0 ? 0 : 1000;
                updateControl(
                  { delayMs: nextDelay },
                  nextDelay > 0
                    ? 'Enabled 1s simulated DB latency — refresh twice to compare Miss vs Edge Cache Hit.'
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

            <button
              type="button"
              disabled={comparing}
              data-testid="classic-run-edge-compare"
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

            <button
              type="button"
              data-testid="classic-reload-page"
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
              data-testid="classic-edge-compare-result"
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

          {notice ? (
            <div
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
              {notice}
            </div>
          ) : null}
        </section>

        {/* Slot 1: Remote RSC Service App consumed by Non-RSC Host */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#e4e4e7' }}>
              Remote RSC Service App consumed by Non-RSC Host (<code style={{ color: '#67e8f9' }}>{productRemoteId}</code>)
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', color: '#71717a', fontFamily: 'monospace' }}>
                In-place RSC Flight Filter:
              </span>
              {CATEGORIES.map(cat => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`classic-flight-filter-${cat}`}
                    onClick={() => setCategory(cat)}
                    style={{
                      border: active ? '1px solid #3b82f6' : '1px solid #27272a',
                      background: active ? 'rgba(59, 130, 246, 0.2)' : '#111113',
                      color: active ? '#bfdbfe' : '#a1a1aa',
                      borderRadius: '999px',
                      padding: '4px 10px',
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
          </div>

          <ReactRemote
            id={productRemoteId}
            props={{
              category,
              delayMs: initial.delayMs,
              cacheEpoch: initial.cacheEpoch,
              showSeams,
            }}
          />
        </section>

        {/* Slot 2: Post-Render On-Demand Remote RSC Mount */}
        <section
          style={{
            borderRadius: '12px',
            padding: '16px 18px',
            background: '#111114',
            border: '1px dashed #3f3f46',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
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
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#f4f4f5' }}>
                Post-Render Dynamic Remote RSC Mount
              </div>
              <div style={{ fontSize: '12px', color: '#a1a1aa' }}>
                Standard Next.js / vinext RSC cannot dynamically mount an external RSC service after initial page render without route transitions. Click below to stream a remote RSC Service App on-demand in-place:
              </div>
            </div>
            <button
              type="button"
              data-testid="toggle-deferred-rsc"
              onClick={() => setMountDeferredRsc(v => !v)}
              style={{
                border: mountDeferredRsc
                  ? '1px solid #ef4444'
                  : '1px solid #22d3ee',
                background: mountDeferredRsc
                  ? 'rgba(239, 68, 68, 0.16)'
                  : 'rgba(6, 182, 212, 0.18)',
                color: '#f4f4f5',
                borderRadius: '8px',
                padding: '7px 14px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'monospace',
              }}
            >
              {mountDeferredRsc
                ? 'Unmount Deferred RSC'
                : '+ Mount Remote RSC Service Now'}
            </button>
          </div>

          {mountDeferredRsc ? (
            <div data-testid="deferred-rsc-slot">
              <ReactRemote
                id={productRemoteId}
                props={{
                  category: 'electronics',
                  delayMs: 0,
                  cacheEpoch: initial.cacheEpoch,
                  showSeams: true,
                }}
              />
            </div>
          ) : null}
        </section>
      </main>
    </div>
  );
}
