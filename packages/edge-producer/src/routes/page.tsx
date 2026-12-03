import { Link, useLoaderData } from '@modern-js/runtime/router';
import { useState } from 'react';
import type { EdgeOverviewData } from './page.data';

const REGIONS = ['ALL', 'APAC', 'US', 'Europe'] as const;

export default function Page() {
  const data = useLoaderData() as EdgeOverviewData;
  const [regionFilter, setRegionFilter] =
    useState<(typeof REGIONS)[number]>('ALL');
  const [pings, setPings] = useState(0);

  const visibleNodes = data.nodes.filter(node =>
    regionFilter === 'ALL' ? true : node.region.startsWith(regionFilter),
  );

  return (
    <div>
      <div className="ep-toolbar">
        <div className="ep-filters" role="group" aria-label="Filter by region">
          {REGIONS.map(region => (
            <button
              key={region}
              type="button"
              className={`ep-btn ${regionFilter === region ? 'is-active' : ''}`}
              onClick={() => setRegionFilter(region)}
            >
              {region}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, color: '#71717a' }}>
            Loader: <strong>{data.renderSource}</strong>
          </span>
          <button
            type="button"
            data-testid="hydration-ping-btn"
            className="ep-btn ep-btn-primary"
            onClick={() => setPings(v => v + 1)}
          >
            Interactive Hydration Ping: {pings}
          </button>
        </div>
      </div>

      <div className="ep-grid">
        {visibleNodes.map(node => {
          const isNearest = node.colo === data.activeColo;
          return (
            <Link
              key={node.colo}
              to={`/nodes/${node.colo}`}
              className={`ep-card ${isNearest ? 'is-nearest' : ''}`}
            >
              <div className="ep-card-top">
                <span className="ep-colo">{node.colo}</span>
                <span
                  className={`ep-badge ${isNearest ? 'ep-badge-nearest' : ''}`}
                >
                  {isNearest ? 'Nearest PoP' : node.tier}
                </span>
              </div>
              <div className="ep-city">
                {node.city} · {node.region}
              </div>
              <div className="ep-metrics">
                <div>
                  <span className="ep-metric-label">NDJSON Stream</span>
                  <span className="ep-metric-val">
                    {node.ndjsonRenderMs} ms
                  </span>
                </div>
                <div>
                  <span className="ep-metric-label">Weather</span>
                  <span className="ep-metric-val">
                    {node.tempC}°C · {node.condition}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
