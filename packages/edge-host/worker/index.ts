import { AsyncLocalStorage } from 'node:async_hooks';
import {
  createEdgeBridgeServiceIngressMiddleware,
  registerServiceConfig,
} from '@modern-js/plugin-module-federation/service';

interface Env {
  ASSETS: Fetcher;
  EDGE_PRODUCER_SERVICE: Fetcher;
  EDGE_PRODUCER_ORIGIN?: string;
}

interface RequestTelemetry {
  transport: 'binding' | 'http';
  env: Env;
  producerColo?: string;
  cacheStatus?: string;
  serviceMs?: number;
}

const telemetryStorage = new AsyncLocalStorage<RequestTelemetry>();

let cachedRequestHandler: any;
let cachedHtmlTemplate: string | undefined;
let cachedRouteManifest: Record<string, unknown> | undefined;
let cachedIngress:
  | ReturnType<typeof createEdgeBridgeServiceIngressMiddleware>
  | undefined;
let serviceConfigRegistered = false;

function createMeasuredFetch(
  transport: 'binding' | 'http',
  env: Env,
): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const start = performance.now();
    const response =
      transport === 'binding'
        ? await env.EDGE_PRODUCER_SERVICE.fetch(input as RequestInfo, init)
        : await fetch(input, init);
    const store = telemetryStorage.getStore();
    if (store) {
      store.serviceMs = performance.now() - start;
      store.producerColo =
        response.headers.get('x-edge-producer-colo') || undefined;
      store.cacheStatus =
        response.headers.get('x-mf-bridge-cache') || undefined;
    }
    return response;
  }) as typeof fetch;
}

function ensureServiceConfig(producerOrigin: string) {
  if (serviceConfigRegistered) return;
  serviceConfigRegistered = true;
  (
    globalThis as { __EDGE_MANIFEST_FETCH__?: typeof fetch }
  ).__EDGE_MANIFEST_FETCH__ = ((input: RequestInfo | URL, init?: RequestInit) => {
    const store = telemetryStorage.getStore();
    const targetUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (
      store?.transport === 'binding' &&
      targetUrl.startsWith(producerOrigin)
    ) {
      return store.env.EDGE_PRODUCER_SERVICE.fetch(input as RequestInfo, init);
    }
    return undefined as unknown as Promise<Response>;
  }) as typeof fetch;

  registerServiceConfig('edge_service_host', {
    '*': {
      forwardHeaders: [
        'accept-language',
        'x-edge-host-colo',
        'x-edge-country',
        'x-edge-transport',
      ],
      resolveFetch: ({ remoteName }) => {
        if (remoteName !== 'edge_pulse_producer') return undefined;
        const store = telemetryStorage.getStore();
        if (!store) return undefined;
        return createMeasuredFetch(store.transport, store.env);
      },
    },
  });
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);
    const cf = request.cf as
      | { colo?: string; country?: string }
      | undefined;
    const hostColo = cf?.colo || 'LOCAL';
    const country = cf?.country || 'XX';

    // 1. Static Host assets (immutable cache)
    if (url.pathname.startsWith('/static/')) {
      const assetRes = await env.ASSETS.fetch(request);
      const headers = new Headers(assetRes.headers);
      headers.set('cache-control', 'public, max-age=31536000, immutable');
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }

    const producerOrigin = (
      env.EDGE_PRODUCER_ORIGIN ||
      'https://app-federation-edge-producer.hanric-zhang.workers.dev'
    ).replace(/\/+$/, '');
    const transport: 'binding' | 'http' =
      url.searchParams.get('transport') === 'http' ? 'http' : 'binding';

    const telemetry: RequestTelemetry = { transport, env };

    // 1b. Direct Service App NDJSON latency probe (0-hop Service Binding vs Public HTTP)
    if (url.pathname === '/_edge/probe') {
      const start = performance.now();
      const serviceUrl = `${producerOrigin}/_modern/mf/service/EdgePulseApp`;
      const probeInit: RequestInit = {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          protocol: 'module-federation/bridge-ssr/producer/v1',
          request: {
            instanceId: `probe-${transport}`,
            identifierPrefix: 'probe-p-',
            moduleName: 'edge_pulse_producer/EdgePulseApp',
            url: `${url.origin}/`,
            basename: '/',
            props: { hostColo, country, transport },
            headers: {
              'x-edge-host-colo': hostColo,
              'x-edge-country': country,
              'x-edge-transport': transport,
            },
          },
        }),
      };
      const upstream =
        transport === 'binding'
          ? await env.EDGE_PRODUCER_SERVICE.fetch(serviceUrl, probeInit)
          : await fetch(serviceUrl, probeInit);
      const ttfbMs = performance.now() - start;
      const bodyText = await upstream.text();
      const totalMs = performance.now() - start;
      const frames = bodyText.trim() ? bodyText.trim().split('\n').length : 0;
      return new Response(
        JSON.stringify({
          ok: upstream.ok,
          status: upstream.status,
          hostColo,
          producerColo: upstream.headers.get('x-edge-producer-colo') || hostColo,
          transport,
          cache: upstream.headers.get('x-mf-bridge-cache') || 'none',
          producerTiming: upstream.headers.get('server-timing') || '',
          serviceTtfbMs: Math.round(ttfbMs * 10) / 10,
          serviceTotalMs: Math.round(totalMs * 10) / 10,
          frames,
        }),
        {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'server-timing': `service-${transport};dur=${totalMs.toFixed(2)};desc="${upstream.headers.get('x-edge-producer-colo') || hostColo}"`,
          },
        },
      );
    }

    return telemetryStorage.run(telemetry, async () => {
      // 2. Same-origin Service App ingress (for ?csr=true browser recovery)
      if (url.pathname.startsWith('/_modern/mf/service/')) {
        cachedIngress ??= createEdgeBridgeServiceIngressMiddleware(
          () => ({
            '*': {
              forwardHeaders: [
                'accept-language',
                'x-edge-host-colo',
                'x-edge-country',
                'x-edge-transport',
              ],
              resolveFetch: ({ remoteName }) => {
                if (remoteName !== 'edge_pulse_producer') return undefined;
                const store = telemetryStorage.getStore();
                if (!store) return undefined;
                return createMeasuredFetch(store.transport, store.env);
              },
            },
          }),
          {
            name: 'edge_service_host',
            remotes: [
              {
                name: 'edge_pulse_producer',
                entry: `${producerOrigin}/mf-manifest.json`,
              },
            ],
            plugins: [
              {
                name: 'edge-service-binding-manifest-fetch',
                async fetch(manifestUrl: string, options?: RequestInit) {
                  const store = telemetryStorage.getStore();
                  if (
                    store?.transport === 'binding' &&
                    manifestUrl.startsWith(producerOrigin)
                  ) {
                    return store.env.EDGE_PRODUCER_SERVICE.fetch(
                      manifestUrl,
                      options,
                    );
                  }
                  return undefined as any;
                },
              },
            ],
          },
        );

        let passed = false;
        const ingressRes = await cachedIngress(
          {
            req: { raw: request },
            get: () => ({
              track<T>(promise: Promise<T>): Promise<T> {
                ctx.waitUntil(promise.catch(() => {}));
                return promise;
              },
            }),
          },
          async () => {
            passed = true;
          },
        );
        if (!passed && ingressRes) {
          return ingressRes;
        }
      }

      // 3. Edge Streaming SSR (Host Worker + Service Binding NDJSON Producer)
      const totalStart = performance.now();
      ensureServiceConfig(producerOrigin);

      if (!cachedHtmlTemplate || !cachedRouteManifest) {
        const [htmlRes, routeManifestRes] = await Promise.all([
          env.ASSETS.fetch(
            new Request(new URL('/html/index/index.html', url.origin)),
          ),
          env.ASSETS.fetch(
            new Request(new URL('/routes-manifest.json', url.origin)),
          ),
        ]);
        cachedHtmlTemplate = await htmlRes.text();
        cachedRouteManifest = routeManifestRes.ok
          ? ((await routeManifestRes.json()) as Record<string, unknown>)
          : {};
      }

      if (!cachedRequestHandler) {
        const workerEntry: any = await import('../dist/worker/index.js');
        cachedRequestHandler = await (
          workerEntry.requestHandler ?? workerEntry.default?.requestHandler
        );
      }

      const enrichedHeaders = new Headers(request.headers);
      enrichedHeaders.set('x-edge-host-colo', hostColo);
      enrichedHeaders.set('x-edge-country', country);
      enrichedHeaders.set('x-edge-transport', transport);
      const ssrRequest = new Request(request.url, {
        method: request.method,
        headers: enrichedHeaders,
      });

      const response: Response = await cachedRequestHandler(ssrRequest, {
        resource: {
          entryName: 'index',
          route: {
            entryName: 'index',
            urlPath: '/',
            isSSR: true,
            isStream: true,
          },
          routeManifest: cachedRouteManifest,
          loadableStats: {},
          htmlTemplate: cachedHtmlTemplate,
        },
        config: { ssr: { mode: 'stream', forceCSR: true } },
        params: {},
        loaderContext: new Map(),
        work: {
          track<T>(promise: Promise<T>): Promise<T> {
            ctx.waitUntil(promise.catch(() => {}));
            return promise;
          },
        },
        onError: console.error,
        onTiming: () => {},
      });

      const totalMs = (performance.now() - totalStart).toFixed(2);
      const headers = new Headers(response.headers);
      headers.set('x-edge-host-colo', hostColo);
      if (telemetry.producerColo) {
        headers.set('x-edge-producer-colo', telemetry.producerColo);
      }
      headers.set('x-edge-transport', transport);
      if (telemetry.cacheStatus) {
        headers.set('x-edge-service-cache', telemetry.cacheStatus);
      }
      if (telemetry.serviceMs !== undefined) {
        headers.set('x-edge-service-ms', telemetry.serviceMs.toFixed(2));
      }
      const timingParts = [
        `host-ssr;dur=${totalMs};desc="${hostColo}"`,
        ...(telemetry.serviceMs !== undefined
          ? [
              `service-${transport};dur=${telemetry.serviceMs.toFixed(2)};desc="${telemetry.producerColo || hostColo}:${telemetry.cacheStatus || 'live'}"`,
            ]
          : []),
      ];
      headers.set('server-timing', timingParts.join(', '));
      headers.set('cache-control', 'no-store');

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    });
  },
};
