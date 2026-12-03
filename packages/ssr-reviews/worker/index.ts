import serviceProvider from '../dist/worker/mf-service-provider.js';

interface Env {
  ASSETS: Fetcher;
}

const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, HEAD, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers':
    'x-mf-bridge-cache, x-edge-producer-colo, server-timing',
};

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
    const cf = request.cf as { colo?: string } | undefined;
    const colo = cf?.colo || 'LOCAL';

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
        const cacheStatus =
          serviceRes.headers.get('x-mf-bridge-cache') || 'none';
        return withHeaders(serviceRes, {
          ...CORS_HEADERS,
          'x-edge-producer-colo': colo,
          'server-timing': `ssr-reviews;dur=${dur};desc="${colo}", reviews-cache;desc="${cacheStatus}"`,
        });
      }
    }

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

    return new Response(
      JSON.stringify(
        {
          service: 'ssr_reviews',
          mode: 'ssr',
          colo,
          manifest: `${url.origin}/mf-manifest.json`,
          exposes: ['./ReviewsV1', './ReviewsV2'],
        },
        null,
        2,
      ),
      {
        headers: {
          ...CORS_HEADERS,
          'content-type': 'application/json; charset=utf-8',
        },
      },
    );
  },
};
