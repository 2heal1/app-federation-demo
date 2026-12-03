import { Link, Outlet, useLocation } from '@modern-js/runtime/router';
import type React from 'react';
import './pulse.css';

export interface EdgePulseLayoutProps {
  hostColo?: string;
  transport?: string;
  country?: string;
}

export default function Layout({
  hostColo,
  transport,
  country,
}: EdgePulseLayoutProps) {
  const location = useLocation();
  const isOverview =
    location.pathname === '/' || location.pathname.endsWith('/pulse');

  return (
    <section className="ep-shell" data-testid="edge-pulse-service-app">
      <header className="ep-header">
        <div className="ep-title-group">
          <div className="ep-kicker">
            <span className="ep-dot" />
            <span>SERVICE APP · IS_SERVICE=TRUE · WINTERTC ISOLATE</span>
          </div>
          <h2 className="ep-title">Edge Pulse · Global PoP Telemetry</h2>
        </div>
        <div className="ep-meta-pills">
          {hostColo ? (
            <span className="ep-pill ep-pill-accent">
              Served at PoP: <strong>{hostColo}</strong>
              {country ? ` (${country})` : ''}
            </span>
          ) : null}
          {transport ? (
            <span className="ep-pill">
              Transport: <strong>{transport}</strong>
            </span>
          ) : null}
          <span className="ep-pill ep-pill-safe">
            0 <code>eval</code> · 0 <code>vm</code> · 0 <code>ssrRemoteEntry</code>
          </span>
        </div>
      </header>

      <nav className="ep-nav" aria-label="Edge Pulse routes">
        <Link to="/" className={`ep-nav-link ${isOverview ? 'is-active' : ''}`}>
          Global PoPs
        </Link>
        <Link
          to="/nodes/HKG"
          className={`ep-nav-link ${location.pathname.includes('/nodes/HKG') ? 'is-active' : ''}`}
        >
          HKG Node
        </Link>
        <Link
          to="/nodes/SIN"
          className={`ep-nav-link ${location.pathname.includes('/nodes/SIN') ? 'is-active' : ''}`}
        >
          SIN Node
        </Link>
        <Link
          to="/nodes/NRT"
          className={`ep-nav-link ${location.pathname.includes('/nodes/NRT') ? 'is-active' : ''}`}
        >
          NRT Node
        </Link>
        <Link
          to="/nodes/SJC"
          className={`ep-nav-link ${location.pathname.includes('/nodes/SJC') ? 'is-active' : ''}`}
        >
          SJC Node
        </Link>
      </nav>

      <div className="ep-body">
        <Outlet />
      </div>
    </section>
  );
}
