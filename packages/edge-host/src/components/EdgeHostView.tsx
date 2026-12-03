import { loadRemote } from '@module-federation/enhanced/runtime';
import { createModernReactRemote } from '@modern-js/runtime/mf';
import { useRouteLoaderData } from '@modern-js/runtime/router';
import { useCallback, useEffect, useState } from 'react';
import type { HostLayoutData } from '../routes/layout.data';

const EdgePulseRemote = createModernReactRemote<{
  hostColo?: string;
  country?: string;
  transport?: string;
}>({
  remote: () => loadRemote('edge_pulse_producer/EdgePulseApp') as any,
  basename: '/',
  loading: (
    <div className="eh-loading">
      Streaming Edge Pulse Service App from nearest Cloudflare PoP…
    </div>
  ),
});

const VERCEL_ORIGIN =
  process.env.DEMO_VERCEL_ORIGIN || 'https://app-federation-consumer.vercel.app';
const PRODUCER_ORIGIN =
  process.env.DEMO_EDGE_PRODUCER_ORIGIN ||
  'https://app-federation-edge-producer.hanric-zhang.workers.dev';

interface BenchSample {
  id: string;
  label: string;
  sub: string;
  ttfbMs: number | null;
  serverMs: string;
  colo: string;
  cache: string;
  accent: 'emerald' | 'blue' | 'zinc';
  error?: string;
}

function parseServerTiming(header: string | null): string {
  if (!header) return '—';
  const parts = header
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
    .map(part => {
      const [name, ...rest] = part.split(';');
      const dur = rest.find(r => r.startsWith('dur='))?.slice(4);
      const desc = rest
        .find(r => r.startsWith('desc='))
        ?.slice(5)
        .replace(/^"|"$/g, '');
      if (dur && desc) return `${name}: ${dur}ms (${desc})`;
      if (dur) return `${name}: ${dur}ms`;
      if (desc) return `${name}: ${desc}`;
      return name;
    });
  return parts.join(' · ') || '—';
}

export function EdgeHostView() {
  const layoutData = (useRouteLoaderData('layout') as HostLayoutData | undefined) || {
    hostColo: 'EDGE',
    country: 'XX',
    transport: 'binding' as const,
    renderMode: 'ssr' as const,
    renderedAt: '',
  };

  const [initialTiming, setInitialTiming] = useState<{
    ttfbMs: number;
    serverTiming: string;
  } | null>(null);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<BenchSample[]>([]);

  useEffect(() => {
    try {
      const nav = performance.getEntriesByType(
        'navigation',
      )[0] as PerformanceNavigationTiming & {
        serverTiming?: ReadonlyArray<{
          name: string;
          duration: number;
          description: string;
        }>;
      };
      if (nav) {
        const ttfbMs = Math.max(
          0,
          Math.round((nav.responseStart - nav.requestStart) * 10) / 10,
        );
        const st =
          nav.serverTiming
            ?.map(entry =>
              entry.duration > 0
                ? `${entry.name}: ${entry.duration.toFixed(1)}ms${entry.description ? ` (${entry.description})` : ''}`
                : `${entry.name}: ${entry.description}`,
            )
            .join(' · ') || 'Edge Streaming SSR';
        setInitialTiming({ ttfbMs, serverTiming: st });
      }
    } catch {
      // Ignore environments without Navigation Timing API.
    }
  }, []);

  const runBenchmark = useCallback(async () => {
    setRunning(true);
    const stamp = Date.now();
    const probes: BenchSample[] = [];

    const measureEdge = async (
      id: string,
      label: string,
      sub: string,
      path: string,
      accent: 'emerald' | 'blue',
    ): Promise<BenchSample> => {
      try {
        const t0 = performance.now();
        const res = await fetch(path, { cache: 'no-store' });
        const ttfbMs = Math.round((performance.now() - t0) * 10) / 10;
        await res.text();
        const hostColo = res.headers.get('x-edge-host-colo') || 'EDGE';
        const prodColo = res.headers.get('x-edge-producer-colo') || hostColo;
        const cache = res.headers.get('x-edge-service-cache') || 'live';
        const serverMs = parseServerTiming(res.headers.get('server-timing'));
        return {
          id,
          label,
          sub,
          ttfbMs,
          serverMs,
          colo: `${hostColo} → ${prodColo}`,
          cache: cache.toUpperCase(),
          accent,
        };
      } catch (err) {
        return {
          id,
          label,
          sub,
          ttfbMs: null,
          serverMs: '—',
          colo: '—',
          cache: 'ERR',
          accent,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    };

    const measureProbe = async (
      id: string,
      label: string,
      sub: string,
      path: string,
      accent: 'emerald' | 'blue',
    ): Promise<BenchSample> => {
      try {
        const t0 = performance.now();
        const res = await fetch(path, { cache: 'no-store' });
        const clientMs = Math.round((performance.now() - t0) * 10) / 10;
        const data = (await res.json()) as {
          hostColo: string;
          producerColo: string;
          cache: string;
          serviceTotalMs: number;
          frames: number;
        };
        return {
          id,
          label,
          sub,
          ttfbMs: clientMs,
          serverMs: `Edge IPC ${data.serviceTotalMs}ms · ${data.frames} NDJSON frames`,
          colo: `${data.hostColo} → ${data.producerColo}`,
          cache: (data.cache || 'live').toUpperCase(),
          accent,
        };
      } catch (err) {
        return {
          id,
          label,
          sub,
          ttfbMs: null,
          serverMs: '—',
          colo: '—',
          cache: 'ERR',
          accent,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    };

    // 1. Full Edge Streaming SSR page (Host + 0-hop Service Binding Producer)
    probes.push(
      await measureEdge(
        'binding',
        'Edge Streaming SSR (Service Binding)',
        'Full HTML shell + 0-hop in-PoP Producer NDJSON stream',
        `/?transport=binding&bench=${stamp}`,
        'emerald',
      ),
    );

    // 2. Direct 0-hop Service Binding NDJSON round-trip
    probes.push(
      await measureProbe(
        'probe-binding',
        'Service Binding IPC (0-hop NDJSON)',
        'Host Isolate → Producer Isolate inside same Cloudflare PoP',
        `/_edge/probe?transport=binding&bench=${stamp}`,
        'emerald',
      ),
    );

    // 3. Direct browser HTTPS call to Edge Producer Service App (CORS NDJSON)
    try {
      const t0 = performance.now();
      const res = await fetch(
        `${PRODUCER_ORIGIN}/_modern/mf/service/EdgePulseApp`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({
            protocol: 'module-federation/bridge-ssr/producer/v1',
            request: {
              instanceId: 'browser-direct-probe',
              identifierPrefix: 'direct-p-',
              moduleName: 'edge_pulse_producer/EdgePulseApp',
              url: `${window.location.origin}/`,
              basename: '/',
              props: { hostColo: layoutData.hostColo, transport: 'Direct HTTPS' },
            },
          }),
        },
      );
      const clientMs = Math.round((performance.now() - t0) * 10) / 10;
      const bodyText = await res.text();
      const frames = bodyText.trim() ? bodyText.trim().split('\n').length : 0;
      const prodColo = res.headers.get('x-edge-producer-colo') || 'EDGE';
      const cache = (res.headers.get('x-mf-bridge-cache') || 'live').toUpperCase();
      probes.push({
        id: 'probe-http',
        label: 'Direct HTTPS → Edge Producer (NDJSON)',
        sub: 'Browser direct POST to Producer Worker over public HTTPS',
        ttfbMs: clientMs,
        serverMs: `${parseServerTiming(res.headers.get('server-timing'))} · ${frames} frames`,
        colo: `Browser → ${prodColo}`,
        cache,
        accent: 'blue',
      });
    } catch (err) {
      probes.push({
        id: 'probe-http',
        label: 'Direct HTTPS → Edge Producer (NDJSON)',
        sub: 'Browser direct POST to Producer Worker over public HTTPS',
        ttfbMs: null,
        serverMs: '—',
        colo: '—',
        cache: 'ERR',
        accent: 'blue',
        error: err instanceof Error ? err.message : String(err),
      });
    }

    // 3. Vercel Region Node.js SSR (baseline comparison)
    try {
      const t0 = performance.now();
      await fetch(`${VERCEL_ORIGIN}/weather/overview?bench=${stamp}`, {
        mode: 'no-cors',
        cache: 'no-store',
      });
      const ttfbMs = Math.round((performance.now() - t0) * 10) / 10;
      probes.push({
        id: 'vercel',
        label: 'Vercel Region Node.js SSR',
        sub: 'Centralized Node function + vm ssrRemoteEntry.js',
        ttfbMs,
        serverMs: 'Cross-region round-trip',
        colo: 'Region Node',
        cache: 'ORIGIN',
        accent: 'zinc',
      });
    } catch (err) {
      probes.push({
        id: 'vercel',
        label: 'Vercel Region Node.js SSR',
        sub: 'Centralized Node function + vm ssrRemoteEntry.js',
        ttfbMs: null,
        serverMs: '—',
        colo: 'Region Node',
        cache: 'ERR',
        accent: 'zinc',
        error: err instanceof Error ? err.message : String(err),
      });
    }

    setResults(probes);
    setRunning(false);
  }, []);

  const maxMs = Math.max(
    1,
    ...results.map(r => (typeof r.ttfbMs === 'number' ? r.ttfbMs : 0)),
  );
  const bindingSample = results.find(r => r.id === 'binding');
  const vercelSample = results.find(r => r.id === 'vercel');
  const speedup =
    bindingSample?.ttfbMs && vercelSample?.ttfbMs && bindingSample.ttfbMs > 0
      ? (vercelSample.ttfbMs / bindingSample.ttfbMs).toFixed(1)
      : null;

  return (
    <div className="eh-stack">
      <section className="eh-hero">
        <div className="eh-hero-copy">
          <h1>Federated Streaming SSR at the Edge</h1>
          <p>
            Host Worker renders its shell natively with{' '}
            <code>react-dom/server.edge</code> and streams the isolated Producer
            Service App over{' '}
            <strong>
              Cloudflare Service Binding (<code>application/x-ndjson</code>)
            </strong>{' '}
            inside the same nearest PoP — zero <code>eval</code>, zero{' '}
            <code>vm</code>, zero <code>ssrRemoteEntry.js</code>.
          </p>
        </div>

        <div className="eh-initial-card">
          <div className="eh-initial-label">THIS DOCUMENT LOAD</div>
          <div className="eh-initial-val">
            {initialTiming ? `${initialTiming.ttfbMs} ms` : 'Streaming…'}
          </div>
          <div className="eh-initial-sub">
            {initialTiming
              ? initialTiming.serverTiming
              : `Host PoP ${layoutData.hostColo} · ${layoutData.transport}`}
          </div>
        </div>
      </section>

      <EdgePulseRemote
        hostColo={layoutData.hostColo}
        country={layoutData.country}
        transport={
          layoutData.transport === 'http'
            ? 'Public HTTP'
            : 'Service Binding (0-hop)'
        }
      />

      <section className="eh-bench" data-testid="edge-benchmark">
        <div className="eh-bench-head">
          <div>
            <h2>Live Edge vs Region Latency Benchmark</h2>
            <p>
              Measures real end-to-end TTFB from your browser to Cloudflare
              Workers (0-hop Service Binding vs Public HTTP) against centralized
              Node.js SSR on Vercel.
            </p>
          </div>
          <button
            type="button"
            className="eh-bench-btn"
            disabled={running}
            onClick={runBenchmark}
          >
            {running ? 'Running live probes…' : '⚡ Run Live Speed Test'}
          </button>
        </div>

        {speedup ? (
          <div className="eh-speedup">
            ⚡ Edge Service Binding was <strong>{speedup}× faster</strong> than
            Region Node.js SSR from your location
          </div>
        ) : null}

        {results.length > 0 ? (
          <div className="eh-bench-list">
            {results.map(item => {
              const pct =
                item.ttfbMs !== null
                  ? Math.max(8, Math.round((item.ttfbMs / maxMs) * 100))
                  : 0;
              return (
                <div key={item.id} className="eh-bench-row">
                  <div className="eh-bench-meta">
                    <div>
                      <strong>{item.label}</strong>
                      <span className="eh-bench-sub">{item.sub}</span>
                    </div>
                    <div className="eh-bench-nums">
                      <span className="eh-bench-colo">{item.colo}</span>
                      <span className="eh-bench-ms">
                        {item.ttfbMs !== null ? `${item.ttfbMs} ms` : item.error}
                      </span>
                    </div>
                  </div>
                  <div className="eh-bar-track">
                    <div
                      className={`eh-bar-fill eh-bar-${item.accent}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="eh-bench-timing">
                    <span>Server-Timing: {item.serverMs}</span>
                    <span>Cache: {item.cache}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="eh-bench-empty">
            Click <strong>⚡ Run Live Speed Test</strong> to probe live TTFB &{' '}
            <code>Server-Timing</code> headers across all 3 transports.
          </div>
        )}
      </section>
    </div>
  );
}
