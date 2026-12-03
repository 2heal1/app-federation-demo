import { Outlet, useLoaderData } from '@modern-js/runtime/router';
import './host.css';
import type { HostLayoutData } from './layout.data';

const CONSOLE_ORIGIN =
  process.env.DEMO_CF_ORIGIN ||
  'https://app-federation-demo.hanric-zhang.workers.dev';
const PRODUCER_ORIGIN =
  process.env.DEMO_EDGE_PRODUCER_ORIGIN ||
  'https://app-federation-edge-producer.hanric-zhang.workers.dev';
const VERCEL_ORIGIN =
  process.env.DEMO_VERCEL_ORIGIN || 'https://app-federation-consumer.vercel.app';

export default function Layout() {
  const meta = useLoaderData() as HostLayoutData;
  const isHttp = meta.transport === 'http';
  const isCsr = meta.renderMode === 'csr';

  const makeHref = (transport: 'binding' | 'http', csr: boolean) => {
    const params = new URLSearchParams();
    if (transport === 'http') params.set('transport', 'http');
    if (csr) params.set('csr', 'true');
    const qs = params.toString();
    return qs ? `/?${qs}` : '/';
  };

  return (
    <div className="eh-root">
      <header className="eh-topbar">
        <div className="eh-topbar-inner">
          <div className="eh-brand">
            <span className="eh-brand-mark">⚡</span>
            <div>
              <div className="eh-brand-title">
                Edge-Native Service App SSR
              </div>
              <div className="eh-brand-sub">
                Dual Cloudflare Workers · WinterTC · Service Binding · React 19
                Streaming
              </div>
            </div>
          </div>

          <div className="eh-controls">
            <div className="eh-seg" role="group" aria-label="Transport mode">
              <a
                href={makeHref('binding', isCsr)}
                className={`eh-seg-item ${!isHttp ? 'is-active' : ''}`}
              >
                Service Binding (0-hop)
              </a>
              <a
                href={makeHref('http', isCsr)}
                className={`eh-seg-item ${isHttp ? 'is-active' : ''}`}
              >
                Public HTTP
              </a>
            </div>

            <div className="eh-seg" role="group" aria-label="Render mode">
              <a
                href={makeHref(isHttp ? 'http' : 'binding', false)}
                className={`eh-seg-item ${!isCsr ? 'is-active' : ''}`}
              >
                Edge SSR
              </a>
              <a
                href={makeHref(isHttp ? 'http' : 'binding', true)}
                className={`eh-seg-item ${isCsr ? 'is-active' : ''}`}
              >
                CSR (?csr=true)
              </a>
            </div>
          </div>
        </div>
      </header>

      <div className="eh-ribbon">
        <div className="eh-ribbon-inner">
          <span className="eh-chip eh-chip-live">
            <span className="eh-pulse" />
            Host Edge PoP: <strong>{meta.hostColo}</strong> ({meta.country})
          </span>
          <span className="eh-chip">
            Transport:{' '}
            <strong>
              {isHttp ? 'Public HTTP fetch' : 'CF Service Binding (0-hop)'}
            </strong>
          </span>
          <span className="eh-chip">
            Runtime: <strong>WinterTC · No nodejs_compat · No eval/vm</strong>
          </span>
          <div className="eh-ext-links">
            <a href={PRODUCER_ORIGIN} target="_blank" rel="noreferrer">
              Producer Worker ↗
            </a>
            <a href={CONSOLE_ORIGIN} target="_blank" rel="noreferrer">
              Deployment Console ↗
            </a>
            <a href={VERCEL_ORIGIN} target="_blank" rel="noreferrer">
              Vercel Node SSR ↗
            </a>
          </div>
        </div>
      </div>

      <main className="eh-main">
        <Outlet />
      </main>
    </div>
  );
}
