import React, { Suspense } from 'react';
import {
  type ProductItem,
  queryProductsServer,
} from '../server-db';
import { ProductCardClient } from '../components/ProductCardClient';

const VERSION: 'v1' | 'v2' =
  process.env.DEMO_VERSION === 'v2' ? 'v2' : 'v1';

const PRODUCER_ORIGIN =
  process.env.DEMO_PRODUCER_ORIGIN ||
  (VERSION === 'v2'
    ? 'https://app-federation-rsc-products-v2.hanric-zhang.workers.dev'
    : 'https://app-federation-rsc-products-v1.hanric-zhang.workers.dev');

export interface ProductListProps {
  category?: string;
  delayMs?: number;
  cacheEpoch?: number;
  showSeams?: boolean;
}

function ProductGlyph({
  icon,
  accent,
  version,
}: {
  icon: ProductItem['icon'];
  accent: string;
  version: 'v1' | 'v2';
}) {
  const stroke = version === 'v2' ? accent : '#a1a1aa';
  const fill = version === 'v2' ? `${accent}1f` : 'rgba(255,255,255,0.03)';
  switch (icon) {
    case 'top':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <path
            d="M32 18L16 30L24 44L32 39V78H64V39L72 44L80 30L64 18C60 25 36 25 32 18Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'shorts':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <path
            d="M24 22H72L78 72H55L48 48L41 72H18L24 22Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <line x1="24" y1="32" x2="72" y2="32" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'shoes':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <path
            d="M16 58C16 46 28 32 34 32C40 32 42 44 54 46C66 48 80 50 80 62V68H16V58Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <line x1="16" y1="62" x2="80" y2="62" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'phone':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <rect
            x="28"
            y="14"
            width="40"
            height="68"
            rx="8"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
          />
          <line x1="42" y1="22" x2="54" y2="22" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="48" cy="72" r="2.5" fill={stroke} />
        </svg>
      );
    case 'laptop':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <rect
            x="20"
            y="22"
            width="56"
            height="38"
            rx="4"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
          />
          <path
            d="M12 66H84L78 74H18L12 66Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'tablet':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <rect
            x="20"
            y="18"
            width="56"
            height="60"
            rx="7"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
          />
          <circle cx="48" cy="70" r="2.2" fill={stroke} />
        </svg>
      );
    case 'ball':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <circle cx="48" cy="48" r="28" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <path d="M20 48H76M48 20V76" stroke={stroke} strokeWidth="2" />
          <path d="M28 28C38 38 38 58 28 68M68 28C58 38 58 58 68 68" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case 'weights':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <rect x="16" y="34" width="12" height="28" rx="3" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <rect x="68" y="34" width="12" height="28" rx="3" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <rect x="28" y="42" width="40" height="12" rx="2" fill={fill} stroke={stroke} strokeWidth="2.5" />
        </svg>
      );
    case 'pack':
      return (
        <svg viewBox="0 0 96 96" width="84" height="84" fill="none">
          <path
            d="M36 24C36 17 60 17 60 24"
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect
            x="24"
            y="24"
            width="48"
            height="54"
            rx="12"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
          />
          <rect x="33" y="48" width="30" height="18" rx="5" stroke={stroke} strokeWidth="2" />
        </svg>
      );
  }
}

async function AsyncProductGrid({
  category,
  delayMs,
}: {
  category?: string;
  delayMs?: number;
}) {
  const result = await queryProductsServer({ category, delayMs });
  const isV2 = VERSION === 'v2';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
          <h2
            data-testid="rsc-product-list-heading"
            style={{
              margin: 0,
              fontSize: '18px',
              fontWeight: 600,
              color: isV2 ? '#ecfeff' : '#d4d4d8',
              letterSpacing: '-0.02em',
            }}
          >
            {category && category !== 'all'
              ? `${category[0].toUpperCase()}${category.slice(1)}`
              : 'All'}
          </h2>
          <span
            style={{
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '14px',
              color: '#71717a',
            }}
          >
            ({result.items.length})
          </span>
          {isV2 ? (
            <span
              data-testid="rsc-version-pill"
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: '999px',
                background: 'rgba(6, 182, 212, 0.16)',
                border: '1px solid rgba(34, 211, 238, 0.45)',
                color: '#67e8f9',
                fontFamily:
                  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              }}
            >
              v2.0 · LIVE HOT-SWAPPED RSC
            </span>
          ) : (
            <span
              data-testid="rsc-version-pill"
              style={{
                fontSize: '11px',
                padding: '2px 8px',
                borderRadius: '999px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid #27272a',
                color: '#a1a1aa',
                fontFamily:
                  'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              }}
            >
              v1.0 · vinext Parity
            </span>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '11px',
            color: '#71717a',
            fontFamily:
              'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          }}
        >
          <span>server-db: {result.serverQueryMs}ms</span>
          <span>·</span>
          <span>server-only secret: {result.serverSecretDigestLen}B (0B in client)</span>
        </div>
      </div>

      {isV2 ? (
        <div
          data-testid="rsc-v2-banner"
          style={{
            borderRadius: '10px',
            padding: '12px 14px',
            background:
              'linear-gradient(135deg, rgba(6,182,212,0.12), rgba(16,185,129,0.08))',
            border: '1px solid rgba(34, 211, 238, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            fontSize: '12px',
            color: '#cffafe',
          }}
        >
          <span>
            <strong>Edge RSC Release v2 Active</strong> — Served independently from{' '}
            <code style={{ color: '#67e8f9' }}>app-federation-rsc-products-v2</code> without rebuilding or redeploying Host.
          </span>
          <span
            style={{
              fontFamily:
                'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '11px',
              color: '#67e8f9',
            }}
          >
            rendered {result.renderedAtIso.slice(11, 19)} UTC
          </span>
        </div>
      ) : null}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
          gap: '18px',
        }}
      >
        {result.items.map(product => (
          <div
            key={product.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              borderRadius: '10px',
              padding: '12px',
              background: isV2 ? '#0c1218' : '#0f0f12',
              border: isV2
                ? '1px solid rgba(34, 211, 238, 0.22)'
                : '1px solid #1f1f23',
            }}
          >
            <div
              style={{
                borderRadius: '8px',
                background: isV2
                  ? 'radial-gradient(circle at 50% 30%, rgba(34,211,238,0.12), rgba(9,9,11,0.92))'
                  : 'rgba(24, 24, 27, 0.72)',
                height: '132px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ProductGlyph
                icon={product.icon}
                accent={product.accent}
                version={VERSION}
              />
            </div>

            <ProductCardClient
              id={product.id}
              name={product.name}
              category={product.category}
              price={product.price}
              rating={product.rating}
              badge={product.badge}
              accent={product.accent}
              version={VERSION}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function ProductGridSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ fontSize: '13px', color: '#71717a', fontFamily: 'monospace' }}>
        Streaming &lt;ProductList&gt; from Edge RSC Worker ({VERSION})...
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
          gap: '18px',
        }}
      >
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            style={{
              height: '214px',
              borderRadius: '10px',
              background: '#141417',
              border: '1px solid #27272a',
            }}
          />
        ))}
      </div>
    </div>
  );
}

export default function ProductList({
  category = 'all',
  delayMs = 0,
  showSeams = true,
}: ProductListProps) {
  const isV2 = VERSION === 'v2';
  const borderColor = isV2 ? '#0891b2' : '#27272a';
  const labelBg = isV2 ? '#083344' : '#18181b';
  const labelColor = isV2 ? '#67e8f9' : '#a1a1aa';

  return (
    <div
      data-mf-rsc-service={`rsc_products_${VERSION}`}
      data-mf-rsc-version={VERSION}
      style={{
        position: 'relative',
        border: showSeams ? `1px dashed ${borderColor}` : '1px solid transparent',
        borderRadius: '10px',
        padding: '22px 18px 18px',
        background: isV2 ? 'rgba(8, 51, 68, 0.14)' : 'rgba(9, 9, 11, 0.65)',
      }}
    >
      {showSeams ? (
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
            &lt;ProductList&gt; (RSC Service · {VERSION} · Cached)
          </span>
          <a
            href={`${PRODUCER_ORIGIN}/mf-manifest.json`}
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
      ) : null}

      <Suspense fallback={<ProductGridSkeleton />}>
        <AsyncProductGrid category={category} delayMs={delayMs} />
      </Suspense>
    </div>
  );
}
