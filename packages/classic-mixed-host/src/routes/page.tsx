import React, { useEffect, useState } from 'react';
import { useLoaderData } from '@modern-js/runtime/router';
import { ReactRemote } from '@modern-js/runtime/mf';
import type { ClassicHostLoaderData } from './page.data';

const RSC_HOST_ORIGIN =
  process.env.DEMO_RSC_HOST_ORIGIN ||
  'https://app-federation-rsc-host.hanric-zhang.workers.dev';

const CATEGORIES = ['all', 'clothing', 'electronics', 'sports'] as const;

declare global {
  interface Window {
    __MF_REACT_AUDIT__?: Record<string, { reactRef: unknown; version: string }>;
  }
}

export default function ClassicMixedHostPage() {
  const initial = useLoaderData() as ClassicHostLoaderData;
  const [state, setState] = useState({
    productVersion: initial.productVersion,
    reviewVersion: initial.reviewVersion,
    delayMs: initial.delayMs,
    cacheEpoch: initial.cacheEpoch,
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('all');
  const [showSeams, setShowSeams] = useState(true);
  const [mountDeferredRsc, setMountDeferredRsc] = useState(false);
  const [reactAudit, setReactAudit] = useState<string>(
    'Checking 3-way shared React 19 singleton...',
  );

  useEffect(() => {
    window.__MF_REACT_AUDIT__ ||= {};
    window.__MF_REACT_AUDIT__.classic_mixed_host = {
      reactRef: React,
      version: React.version,
    };
    const timer = window.setInterval(() => {
      const audit = window.__MF_REACT_AUDIT__ || {};
      const rscEntry = audit[`rsc_products_${initial.productVersion}`];
      const ssrEntry = audit[`ssr_reviews_${initial.reviewVersion}`];
      if (rscEntry && ssrEntry) {
        const allSame =
          rscEntry.reactRef === React && ssrEntry.reactRef === React;
        setReactAudit(
          allSame
            ? `✓ 3-Way Shared React ${React.version} Singleton (Classic Host === RSC Service === SSR Service)`
            : `Mixed React (${React.version} / ${rscEntry.version} / ${ssrEntry.version})`,
        );
        window.clearInterval(timer);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [initial.productVersion, initial.reviewVersion]);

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

  const productRemoteId =
    initial.productVersion === 'v2'
      ? 'rsc_products_v2/ProductList'
      : 'rsc_products_v1/ProductList';
  const reviewRemoteId =
    initial.reviewVersion === 'v2'
      ? 'ssr_reviews/ReviewsV2'
      : 'ssr_reviews/ReviewsV1';

  const hasPendingReload =
    state.productVersion !== initial.productVersion ||
    state.reviewVersion !== initial.reviewVersion ||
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
              Classic Non-RSC Host
            </div>
            <div style={{ fontSize: '11px', color: '#71717a', fontFamily: 'monospace' }}>
              Dual-Mode: RSC + SSR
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
            href={`${RSC_HOST_ORIGIN}/cached-components`}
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
            Classic Non-RSC Host (Mixed)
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
          This Host does <strong>NOT</strong> enable <code style={{ color: '#fcd34d' }}>server.rsc</code> and does <strong>NOT</strong> install <code style={{ color: '#fcd34d' }}>react-server-dom-rspack</code>. Yet it consumes both an <strong>RSC Service App</strong> and a <strong>Classic SSR Service App</strong> side-by-side!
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
          gap: '22px',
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
          <span data-testid="three-way-react-badge" style={{ color: '#6ee7b7' }}>
            {reactAudit}
          </span>
        </div>

        {/* Shared KV Control Plane */}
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <strong style={{ fontSize: '13px', fontFamily: 'monospace', textTransform: 'uppercase' }}>
                Shared Edge Control Plane (Synced with RSC Host)
              </strong>
              <span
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
                PoP: {initial.hostColo} · server.rsc: false
              </span>
            </div>
            <a
              href={`${RSC_HOST_ORIGIN}/cached-components`}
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
                        `Switched ProductList RSC to ${ver} in KV — refresh page to hot-swap!`,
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
                Reviews (Classic SSR):
              </span>
              {(['v1', 'v2'] as const).map(ver => {
                const active = state.reviewVersion === ver;
                return (
                  <button
                    key={ver}
                    type="button"
                    disabled={saving}
                    data-testid={`classic-switch-review-${ver}`}
                    onClick={() =>
                      updateControl(
                        { reviewVersion: ver },
                        `Switched Reviews Classic SSR to ${ver} in KV — refresh page to hot-swap!`,
                      )
                    }
                    style={{
                      border: active
                        ? ver === 'v2'
                          ? '1px solid #f59e0b'
                          : '1px solid #e4e4e7'
                        : '1px solid #27272a',
                      background: active
                        ? ver === 'v2'
                          ? 'rgba(245, 158, 11, 0.22)'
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
              Slot 1 · Remote RSC Service App (<code style={{ color: '#67e8f9' }}>{productRemoteId}</code>)
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', color: '#71717a', fontFamily: 'monospace' }}>
                Flight-only filter:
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

        {/* Slot 2: Remote Classic Non-RSC Streaming SSR Service App */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ fontSize: '13px', fontWeight: 600, color: '#e4e4e7' }}>
            Slot 2 · Remote Classic Non-RSC Streaming SSR Service App (<code style={{ color: '#fcd34d' }}>{reviewRemoteId}</code>)
          </div>
          <ReactRemote id={reviewRemoteId} memoryRoute={{ entryPath: `/${initial.reviewVersion}` }} />
        </section>

        {/* Slot 3: Post-Render On-Demand Remote RSC Mount (Impossible in Standard Monolith RSC) */}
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
                Slot 3 · Post-Render Dynamic Remote RSC Service Mount
              </div>
              <div style={{ fontSize: '12px', color: '#a1a1aa' }}>
                Standard Next.js / vinext RSC cannot dynamically mount an external RSC service after initial page render without route transitions. Click below to fetch &amp; stream a remote RSC Service App on-demand in-place:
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
