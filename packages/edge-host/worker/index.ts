import {
  createEdgeBridgeServiceIngressMiddleware,
  registerServiceConfig,
} from '@modern-js/plugin-module-federation/service';

interface Env {
  ASSETS: Fetcher;
  EDGE_PRODUCER_SERVICE: Fetcher;
  EDGE_PRODUCER_ORIGIN?: string;
}

let cachedRequestHandler: any;
let cachedHtmlTemplate: string | undefined;
let cachedRouteManifest: Record<string, unknown> | undefined;
let cachedIngress:
  | ReturnType<typeof createEdgeBridgeServiceIngressMiddleware>
  | undefined;
let serviceConfigRegistered = false;
let producerBinding: Fetcher | undefined;

function ensureServiceConfig(producerOrigin: string) {
  if (serviceConfigRegistered) return;
  serviceConfigRegistered = true;

  (
    globalThis as { __EDGE_MANIFEST_FETCH__?: typeof fetch }
  ).__EDGE_MANIFEST_FETCH__ = ((
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    const targetUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (producerBinding && targetUrl.startsWith(producerOrigin)) {
      return producerBinding.fetch(input as RequestInfo, init);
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
        if (remoteName !== 'edge_pulse_producer' || !producerBinding) {
          return undefined;
        }
        const binding = producerBinding;
        return ((input: RequestInfo | URL, init?: RequestInit) =>
          binding.fetch(input as RequestInfo, init)) as typeof fetch;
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

    producerBinding = env.EDGE_PRODUCER_SERVICE;
    const producerOrigin = (
      env.EDGE_PRODUCER_ORIGIN ||
      'https://app-federation-edge-producer.hanric-zhang.workers.dev'
    ).replace(/\/+$/, '');

    // 1b. Direct Service App NDJSON latency probe over 0-hop Service Binding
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
            instanceId: 'probe-binding',
            identifierPrefix: 'probe-p-',
            moduleName: 'edge_pulse_producer/EdgePulseApp',
            url: `${url.origin}/`,
            basename: '/',
            props: { hostColo, country, transport: 'Service Binding (0-hop)' },
            headers: {
              'x-edge-host-colo': hostColo,
              'x-edge-country': country,
              'x-edge-transport': 'binding',
            },
          },
        }),
      };
      const upstream = await env.EDGE_PRODUCER_SERVICE.fetch(
        serviceUrl,
        probeInit,
      );
      const ttfbMs = performance.now() - start;
      const bodyText = await upstream.text();
      const totalMs = performance.now() - start;
      const frames = bodyText.trim() ? bodyText.trim().split('\n').length : 0;
      return new Response(
        JSON.stringify({
          ok: upstream.ok,
          status: upstream.status,
          hostColo,
          producerColo:
            upstream.headers.get('x-edge-producer-colo') || hostColo,
          transport: 'binding',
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
            'server-timing': `service-binding;dur=${totalMs.toFixed(2)};desc="${upstream.headers.get('x-edge-producer-colo') || hostColo}"`,
          },
        },
      );
    }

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
              if (remoteName !== 'edge_pulse_producer' || !producerBinding) {
                return undefined;
              }
              const binding = producerBinding;
              return ((input: RequestInfo | URL, init?: RequestInit) =>
                binding.fetch(input as RequestInfo, init)) as typeof fetch;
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
                if (
                  producerBinding &&
                  manifestUrl.startsWith(producerOrigin)
                ) {
                  return producerBinding.fetch(manifestUrl, options);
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

    // 3. Edge Streaming SSR (Host Worker + 0-hop Service Binding NDJSON Producer)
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
    enrichedHeaders.set('x-edge-transport', 'binding');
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
    headers.set('x-edge-transport', 'binding');
    headers.set('server-timing', `host-ssr;dur=${totalMs};desc="${hostColo}"`);
    headers.set('cache-control', 'no-store');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
