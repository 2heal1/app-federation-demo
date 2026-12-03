import type { ReactNode } from 'react';
import './LabLayout.css';

interface LabLayoutProps {
  section?: string;
  title: string;
  consumerOrigin?: string;
  children: ReactNode;
}

export function LabLayout({
  title,
  consumerOrigin,
  children,
}: LabLayoutProps) {
  const renderOrigin =
    consumerOrigin ||
    process.env.MF_LAB_CONSUMER ||
    'https://app-federation-consumer.vercel.app';
  const ssrUrl = new URL('/weather/overview', renderOrigin).toString();
  const csrUrl = new URL('/weather/overview?csr=true', renderOrigin).toString();

  return (
    <div className="demo-shell">
      <header className="demo-shell-header">
        <div className="demo-shell-header-inner">
          <div className="demo-shell-brand">
            <span className="demo-shell-dot" aria-hidden="true" />
            <span className="demo-shell-title">App Federation</span>
            <span className="demo-shell-divider">/</span>
            <span className="demo-shell-subtitle">{title}</span>
          </div>

          <div className="demo-shell-actions">
            <a
              className="demo-shell-link primary"
              href="https://app-federation-edge-host.hanric-zhang.workers.dev"
              target="_blank"
              rel="noreferrer"
            >
              ⚡ Edge Worker SSR (CF) ↗
            </a>
            <a
              className="demo-shell-link"
              href={ssrUrl}
              target="_blank"
              rel="noreferrer"
            >
              Vercel Node SSR ↗
            </a>
            <a
              className="demo-shell-link"
              href={csrUrl}
              target="_blank"
              rel="noreferrer"
            >
              CSR 模式 ↗
            </a>
          </div>
        </div>
      </header>

      <main className="demo-shell-main">{children}</main>
    </div>
  );
}
