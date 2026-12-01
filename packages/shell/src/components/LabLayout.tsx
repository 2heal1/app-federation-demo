import { Link } from '@modern-js/runtime/router';
import type { ReactNode } from 'react';
import './LabLayout.css';

interface LabTab {
  label: string;
  href: string;
  active: boolean;
}

interface LabLayoutProps {
  section?: string;
  title: string;
  tabs?: LabTab[];
  children: ReactNode;
}

export function LabLayout({ title, tabs = [], children }: LabLayoutProps) {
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

          {tabs.length > 0 && (
            <nav className="demo-shell-tabs" aria-label="Console views">
              {tabs.map(tab => (
                <Link
                  key={tab.href}
                  to={tab.href}
                  className={
                    tab.active ? 'demo-shell-tab active' : 'demo-shell-tab'
                  }
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
          )}

          <div className="demo-shell-badges">
            <span className="demo-shell-badge">Cloudflare Workers + KV</span>
            <span className="demo-shell-badge">Vercel SSR Host</span>
          </div>
        </div>
      </header>

      <main className="demo-shell-main">{children}</main>
    </div>
  );
}
