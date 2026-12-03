'use client';

import React, { useEffect, useState } from 'react';

export interface ProductCardClientProps {
  id: string;
  name: string;
  category: string;
  price: number;
  rating: number;
  badge?: string;
  accent: string;
  version: 'v1' | 'v2';
}

declare global {
  interface Window {
    __MF_REACT_AUDIT__?: Record<string, { reactRef: unknown; version: string }>;
  }
}

export function ProductCardClient({
  id,
  name,
  category,
  price,
  rating,
  badge,
  accent,
  version,
}: ProductCardClientProps) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__MF_REACT_AUDIT__ ||= {};
      window.__MF_REACT_AUDIT__[`rsc_products_${version}`] = {
        reactRef: React,
        version: React.version,
      };
    }
  }, [version]);

  if (version === 'v1') {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          marginTop: '10px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <span
            style={{
              fontSize: '13px',
              fontWeight: 500,
              color: '#e4e4e7',
              letterSpacing: '-0.01em',
            }}
          >
            {name}
          </span>
          <span
            style={{
              fontSize: '11px',
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              color: '#71717a',
            }}
          >
            {category}
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', flex: 1 }}>
            <div
              style={{
                height: '6px',
                width: '78%',
                borderRadius: '999px',
                background: '#27272a',
              }}
            />
            <div
              style={{
                height: '6px',
                width: '36%',
                borderRadius: '999px',
                background: '#27272a',
              }}
            />
          </div>
          <button
            type="button"
            data-testid={`rsc-v1-bookmark-${id}`}
            onClick={() => setCount(c => c + 1)}
            style={{
              border: '1px solid #27272a',
              background: count > 0 ? '#1e293b' : '#111113',
              color: count > 0 ? '#93c5fd' : '#a1a1aa',
              borderRadius: '6px',
              padding: '4px 9px',
              fontSize: '11px',
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              cursor: 'pointer',
              transition: 'all 120ms ease',
              whiteSpace: 'nowrap',
            }}
          >
            {count > 0 ? `Saved (${count})` : '+ Save'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        marginTop: '12px',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <span
            style={{
              fontSize: '14px',
              fontWeight: 600,
              color: '#f4f4f5',
              letterSpacing: '-0.01em',
            }}
          >
            {name}
          </span>
          <span
            style={{
              fontSize: '11px',
              color: '#a1a1aa',
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            }}
          >
            {category} · ★ {rating.toFixed(1)}
          </span>
        </div>
        <span
          style={{
            fontSize: '15px',
            fontWeight: 700,
            color: '#67e8f9',
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          }}
        >
          ${price.toFixed(2)}
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <span
          style={{
            fontSize: '10px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            padding: '3px 7px',
            borderRadius: '999px',
            background: 'rgba(6, 182, 212, 0.14)',
            border: '1px solid rgba(34, 211, 238, 0.35)',
            color: '#67e8f9',
          }}
        >
          {badge || 'Edge v2 · In Stock'}
        </span>
        <button
          type="button"
          data-testid={`rsc-v2-bag-${id}`}
          onClick={() => setCount(c => c + 1)}
          style={{
            border: `1px solid ${count > 0 ? '#22d3ee' : 'rgba(34,211,238,0.45)'}`,
            background:
              count > 0
                ? 'linear-gradient(135deg, rgba(6,182,212,0.32), rgba(16,185,129,0.28))'
                : 'rgba(6, 182, 212, 0.12)',
            color: '#ecfeff',
            borderRadius: '7px',
            padding: '5px 10px',
            fontSize: '11px',
            fontWeight: 600,
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            cursor: 'pointer',
            transition: 'all 120ms ease',
            whiteSpace: 'nowrap',
            boxShadow:
              count > 0 ? `0 0 0 1px ${accent}44` : 'none',
          }}
        >
          {count > 0 ? `In Bag (${count})` : 'Add to Bag'}
        </button>
      </div>
    </div>
  );
}
