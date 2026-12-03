import React, { useEffect, useState } from 'react';

export interface ReviewItem {
  id: string;
  author: string;
  role: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  helpfulBase: number;
}

const REVIEWS: ReviewItem[] = [
  {
    id: 'r1',
    author: 'Elena K.',
    role: 'Edge Infra Lead',
    rating: 5,
    title: 'Zero iframe hacks, one React singleton',
    body: 'This non-RSC SSR Service App shares the exact same React 19 runtime as the RSC ProductList right above it.',
    verified: true,
    helpfulBase: 14,
  },
  {
    id: 'r2',
    author: 'Marcus T.',
    role: 'Principal Frontend',
    rating: 5,
    title: 'Independent deploy without rebuilding Host',
    body: 'Switching Reviews v1 -> v2 in the Control Plane streams the new classic SSR bundle over Service Binding instantly.',
    verified: true,
    helpfulBase: 9,
  },
  {
    id: 'r3',
    author: 'Sora W.',
    role: 'Staff Engineer',
    rating: 4,
    title: 'Progressive hydration works alongside RSC Flight',
    body: 'Great escape hatch for existing non-RSC Modern.js teams migrating incrementally to RSC Service Apps.',
    verified: true,
    helpfulBase: 6,
  },
];

declare global {
  interface Window {
    __MF_REACT_AUDIT__?: Record<string, { reactRef: unknown; version: string }>;
  }
}

export function ReviewsWidget({ version }: { version: 'v1' | 'v2' }) {
  const [votes, setVotes] = useState<Record<string, number>>({});
  const [onlyFiveStar, setOnlyFiveStar] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__MF_REACT_AUDIT__ ||= {};
      window.__MF_REACT_AUDIT__[`ssr_reviews_${version}`] = {
        reactRef: React,
        version: React.version,
      };
    }
  }, [version]);

  const isV2 = version === 'v2';
  const visible = onlyFiveStar
    ? REVIEWS.filter(item => item.rating === 5)
    : REVIEWS;
  const borderColor = isV2 ? '#d97706' : '#3f3f46';
  const labelBg = isV2 ? '#451a03' : '#18181b';
  const labelColor = isV2 ? '#fcd34d' : '#d4d4d8';
  const origin =
    process.env.DEMO_SSR_REVIEWS_ORIGIN ||
    'https://app-federation-ssr-reviews.hanric-zhang.workers.dev';

  return (
    <div
      data-mf-ssr-service={`ssr_reviews_${version}`}
      data-mf-ssr-version={version}
      style={{
        position: 'relative',
        border: `1px dashed ${borderColor}`,
        borderRadius: '10px',
        padding: '22px 18px 18px',
        background: isV2 ? 'rgba(69, 26, 3, 0.16)' : 'rgba(9, 9, 11, 0.65)',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: '16px',
          transform: 'translateY(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <span
          style={{
            padding: '2px 8px',
            borderRadius: '999px',
            background: labelBg,
            border: `1px solid ${borderColor}`,
            color: labelColor,
            fontSize: '10px',
            fontWeight: 600,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          }}
        >
          &lt;Reviews&gt; (Classic Non-RSC SSR Service · {version})
        </span>
        <a
          href={`${origin}/mf-manifest.json`}
          target="_blank"
          rel="noreferrer"
          style={{
            padding: '2px 7px',
            borderRadius: '999px',
            background: '#111113',
            border: '1px solid #27272a',
            color: '#71717a',
            fontSize: '10px',
            textDecoration: 'none',
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          }}
        >
          manifest ↗
        </a>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <h3
            data-testid="ssr-reviews-heading"
            style={{
              margin: 0,
              fontSize: '16px',
              fontWeight: 600,
              color: isV2 ? '#fef3c7' : '#e4e4e7',
            }}
          >
            Customer Reviews ({visible.length})
          </h3>
          <span
            style={{
              fontSize: '11px',
              padding: '2px 8px',
              borderRadius: '999px',
              background: isV2
                ? 'rgba(245, 158, 11, 0.16)'
                : 'rgba(255, 255, 255, 0.05)',
              border: isV2
                ? '1px solid rgba(251, 191, 36, 0.4)'
                : '1px solid #27272a',
              color: isV2 ? '#fcd34d' : '#a1a1aa',
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            }}
          >
            {isV2 ? 'v2.0 · Verified Sentiment' : 'v1.0 · Classic HTML Stream'}
          </span>
        </div>

        {isV2 ? (
          <button
            type="button"
            data-testid="ssr-reviews-filter"
            onClick={() => setOnlyFiveStar(v => !v)}
            style={{
              border: '1px solid rgba(251, 191, 36, 0.45)',
              background: onlyFiveStar
                ? 'rgba(245, 158, 11, 0.25)'
                : 'rgba(245, 158, 11, 0.08)',
              color: '#fef3c7',
              borderRadius: '6px',
              padding: '4px 10px',
              fontSize: '11px',
              cursor: 'pointer',
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            }}
          >
            {onlyFiveStar ? 'Showing 5★ Only' : 'Filter: 5★ Only'}
          </button>
        ) : null}
      </div>

      {isV2 ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '10px 12px',
            borderRadius: '8px',
            background: 'rgba(245, 158, 11, 0.09)',
            border: '1px solid rgba(251, 191, 36, 0.25)',
            fontSize: '12px',
            color: '#fde68a',
          }}
        >
          <strong>4.7 / 5.0</strong>
          <div
            style={{
              flex: 1,
              height: '6px',
              borderRadius: '999px',
              background: '#27272a',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: '94%',
                height: '100%',
                background: 'linear-gradient(90deg, #f59e0b, #fbbf24)',
              }}
            />
          </div>
          <span style={{ fontFamily: 'monospace', fontSize: '11px' }}>
            94% positive · SSR v2
          </span>
        </div>
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: '12px',
        }}
      >
        {visible.map(review => {
          const extra = votes[review.id] || 0;
          return (
            <div
              key={review.id}
              style={{
                borderRadius: '8px',
                padding: '12px',
                background: isV2 ? '#14110b' : '#0f0f12',
                border: isV2
                  ? '1px solid rgba(251, 191, 36, 0.22)'
                  : '1px solid #1f1f23',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                    color: '#a1a1aa',
                    fontFamily: 'monospace',
                  }}
                >
                  <span>
                    {review.author} · {review.role}
                  </span>
                  <span style={{ color: isV2 ? '#fbbf24' : '#a1a1aa' }}>
                    {'★'.repeat(review.rating)}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#f4f4f5',
                  }}
                >
                  {review.title}
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: '12px',
                    lineHeight: 1.5,
                    color: '#a1a1aa',
                  }}
                >
                  {review.body}
                </p>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontSize: '10px',
                    color: isV2 ? '#fcd34d' : '#71717a',
                    fontFamily: 'monospace',
                  }}
                >
                  {isV2 ? '✓ Verified Edge Buyer' : 'Classic SSR'}
                </span>
                <button
                  type="button"
                  data-testid={`ssr-review-helpful-${review.id}`}
                  onClick={() =>
                    setVotes(prev => ({
                      ...prev,
                      [review.id]: (prev[review.id] || 0) + 1,
                    }))
                  }
                  style={{
                    border: '1px solid #27272a',
                    background: extra > 0 ? '#27272a' : '#111113',
                    color: extra > 0 ? '#f4f4f5' : '#a1a1aa',
                    borderRadius: '6px',
                    padding: '3px 8px',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                    cursor: 'pointer',
                  }}
                >
                  Helpful ({review.helpfulBase + extra})
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
