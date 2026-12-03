'use server-entry';

import React from 'react';
import { getRequest } from '@modern-js/runtime';
import {
  ControlPlaneAndProductSlot,
  type DemoControlState,
} from './components/ControlPlaneAndProductSlot';

const CLASSIC_HOST_ORIGIN =
  process.env.DEMO_CLASSIC_HOST_ORIGIN ||
  'https://app-federation-classic-host.hanric-zhang.workers.dev';

function Boundary({
  label,
  kind = 'dashed',
  children,
}: {
  label: string;
  kind?: 'solid' | 'dashed';
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        position: 'relative',
        border: `1px ${kind} #27272a`,
        borderRadius: '10px',
        padding: '24px 20px 20px',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: '16px',
          transform: 'translateY(-50%)',
          background: '#18181b',
          border: '1px solid #27272a',
          borderRadius: '999px',
          padding: '2px 9px',
          fontSize: '10px',
          letterSpacing: '0.05em',
          textTransform: 'uppercase',
          color: '#a1a1aa',
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        }}
      >
        {label}
      </div>
      {children}
    </div>
  );
}

export default function App() {
  const req = getRequest();
  const productVersion =
    req.headers.get('x-demo-product-version') === 'v2' ? 'v2' : 'v1';
  const reviewVersion =
    req.headers.get('x-demo-review-version') === 'v2' ? 'v2' : 'v1';
  const delayMs = Number(req.headers.get('x-demo-delay-ms') || '0') || 0;
  const cacheEpoch = Number(req.headers.get('x-demo-cache-epoch') || '1') || 1;
  const hostColo = req.headers.get('x-edge-host-colo') || 'EDGE';

  const initialState: DemoControlState = {
    productVersion,
    reviewVersion,
    delayMs,
    cacheEpoch,
  };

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
      {/* Left Playground Sidebar (1:1 vinext App Router Playground style) */}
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
              background: 'linear-gradient(135deg, #22d3ee, #3b82f6)',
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
              Edge RSC Playground
            </div>
            <div style={{ fontSize: '11px', color: '#71717a', fontFamily: 'monospace' }}>
              Modern.js · Service App RSC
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
            href="/cached-components"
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
            /cached-components (RSC Host)
          </a>
          <a
            href={CLASSIC_HOST_ORIGIN}
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              color: '#a1a1aa',
              textDecoration: 'none',
              fontSize: '13px',
            }}
          >
            Classic Non-RSC Host (Mixed) ↗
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
            Why MF Service App RSC?
          </div>
          Unlike monolith RSC (vinext / Next.js), <code style={{ color: '#67e8f9' }}>&lt;ProductList&gt;</code> runs on its own Cloudflare Worker. Switch <strong>v1 ↔ v2</strong> in the Control Plane and hit Refresh — Host never rebuilds or redeploys.
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        style={{
          padding: '24px 32px 48px',
          maxWidth: '1120px',
          width: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
        }}
      >
        {/* Top URL Breadcrumb Bar */}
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
            <span style={{ color: '#e4e4e7' }}>app-federation-rsc-host</span>
            <span style={{ color: '#52525b' }}>/</span>
            <span style={{ color: '#67e8f9' }}>cached-components</span>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ color: '#71717a' }}>active RSC worker:</span>
            <strong style={{ color: productVersion === 'v2' ? '#67e8f9' : '#e4e4e7' }}>
              rsc_products_{productVersion}
            </strong>
          </div>
        </div>

        <Boundary label="layout.tsx (Edge RSC Host · Zero nodejs_compat)" kind="solid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h1
                style={{
                  margin: '0 0 6px',
                  fontSize: '22px',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: '#f4f4f5',
                }}
              >
                Cached Components · Edge RSC Service App
              </h1>
              <p
                style={{
                  margin: 0,
                  fontSize: '13px',
                  color: '#a1a1aa',
                  lineHeight: 1.6,
                }}
              >
                This page is rendered by an <strong>Edge RSC Host Worker</strong> consuming an independently deployed{' '}
                <strong>Edge RSC Service App Worker</strong> over Cloudflare 0-hop Service Binding. Server Component code stays 100% on the Producer Worker (0 bytes in browser), while interactive{' '}
                <code style={{ color: '#e4e4e7' }}>&quot;use client&quot;</code> cards reuse Host&apos;s React 19 singleton via Module Federation.
              </p>
            </div>

            <Boundary label="page.tsx (Server Component · Dynamic KV Version Pointer)">
              <ControlPlaneAndProductSlot
                initialState={initialState}
                hostColo={hostColo}
                classicHostOrigin={CLASSIC_HOST_ORIGIN}
              />
            </Boundary>
          </div>
        </Boundary>
      </main>
    </div>
  );
}
