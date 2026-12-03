import { Link, useLoaderData } from '@modern-js/runtime/router';
import { useState } from 'react';
import type { EdgeNodeDetailData } from './page.data';

export default function NodeDetailPage() {
  const { node, servedFrom } = useLoaderData() as EdgeNodeDetailData;
  const [samples, setSamples] = useState(1);

  return (
    <div className="ep-detail" data-testid="edge-node-detail">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 12, color: '#0f766e', fontWeight: 600 }}>
            SCOPED SUB-ROUTE · /nodes/{node.colo} · {servedFrom}
          </div>
          <h3 style={{ margin: '4px 0 0', fontSize: 18 }}>
            {node.city} ({node.colo}) — {node.region}
          </h3>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="ep-btn ep-btn-primary"
            onClick={() => setSamples(s => s + 1)}
          >
            Sample Isolate (+{samples})
          </button>
          <Link to="/" className="ep-btn">
            ← Back to PoPs
          </Link>
        </div>
      </div>

      <div className="ep-detail-grid">
        <div className="ep-stat-box">
          <span className="ep-metric-label">Isolate Cold Start</span>
          <div className="ep-stat-num">{node.isolateColdMs} ms</div>
        </div>
        <div className="ep-stat-box">
          <span className="ep-metric-label">NDJSON Stream SSR</span>
          <div className="ep-stat-num">{node.ndjsonRenderMs} ms</div>
        </div>
        <div className="ep-stat-box">
          <span className="ep-metric-label">Active Streams</span>
          <div className="ep-stat-num">
            {(node.activeStreams + samples * 7).toLocaleString()}
          </div>
        </div>
        <div className="ep-stat-box">
          <span className="ep-metric-label">Local Conditions</span>
          <div className="ep-stat-num" style={{ fontSize: 16 }}>
            {node.tempC}°C · {node.condition}
          </div>
        </div>
      </div>
    </div>
  );
}
