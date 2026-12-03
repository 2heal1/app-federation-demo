import serviceProvider from '../dist/worker/mf-service-provider.js';

interface Env {
  ASSETS: Fetcher;
}

const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, HEAD, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers':
    'x-mf-bridge-cache, x-edge-producer-colo, x-edge-producer-country, server-timing',
};

let cachedRequestHandler: any;
let cachedHtmlTemplate: string | undefined;
let cachedRouteManifest: Record<string, unknown> | undefined;

function withHeaders(
  response: Response,
  extra: Record<string, string>,
): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(extra)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const cf = request.cf as
      | { colo?: string; country?: string }
      | undefined;
    const colo = cf?.colo || 'LOCAL';
    const country = cf?.country || 'XX';

    // 1. Service App NDJSON streaming SSR (/_modern/mf/service/*)
    if (
      request.method === 'POST' &&
      url.pathname.startsWith('/_modern/mf/service/')
    ) {
      const start = performance.now();
      const provider = (serviceProvider as any).default || serviceProvider;
      const serviceRes: Response | undefined = await provider.handle(request, {
        work: {
          track<T>(promise: Promise<T>): Promise<T> {
            ctx.waitUntil(promise.catch(() => {}));
            return promise;
          },
        },
      });
      if (serviceRes) {
        const dur = (performance.now() - start).toFixed(2);
        const cacheStatus = serviceRes.headers.get('x-mf-bridge-cache') || 'none';
        return withHeaders(serviceRes, {
          ...CORS_HEADERS,
          'x-edge-producer-colo': colo,
          'x-edge-producer-country': country,
          'server-timing': `producer-ssr;dur=${dur};desc="${colo}", producer-cache;desc="${cacheStatus}"`,
        });
      }
    }

    // 2. Static federation assets (manifest, remoteEntry, JS/CSS chunks)
    if (
      url.pathname === '/mf-manifest.json' ||
      url.pathname === '/mf-stats.json' ||
      url.pathname.startsWith('/remoteEntry') ||
      url.pathname.startsWith('/static/')
    ) {
      const assetRes = await env.ASSETS.fetch(request);
      const isImmutable =
        url.pathname.startsWith('/static/') ||
        /remoteEntry\.[a-f0-9]{8,}\.js$/.test(url.pathname);
      return withHeaders(assetRes, {
        ...CORS_HEADERS,
        'x-edge-producer-colo': colo,
        'cache-control': isImmutable
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=60, stale-while-revalidate=300',
      });
    }

    // 3. Producer's own standalone Modern.js native Edge Streaming SSR
    const start = performance.now();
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

    const ssrResponse: Response = await cachedRequestHandler(request, {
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
      config: { ssr: { mode: 'stream' } },
      params: {},
      loaderContext: new Map(),
      onError: console.error,
      onTiming: () => {},
    });

    const dur = (performance.now() - start).toFixed(2);
    return withHeaders(ssrResponse, {
      'x-edge-producer-colo': colo,
      'x-edge-producer-country': country,
      'server-timing': `producer-standalone-ssr;dur=${dur};desc="${colo}"`,
    });
  },
};
