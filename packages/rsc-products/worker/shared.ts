interface Env {
  ASSETS: Fetcher;
}

const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, HEAD, OPTIONS',
  'access-control-allow-headers': '*',
  'access-control-expose-headers':
    'x-mf-bridge-cache, x-edge-producer-colo, x-edge-producer-version, server-timing',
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

export function createRscProductsWorker(
  serviceProviderModule: unknown,
  version: 'v1' | 'v2',
) {
  return {
    async fetch(
      request: Request,
      env: Env,
      ctx: ExecutionContext,
    ): Promise<Response> {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      const url = new URL(request.url);
      const cf = request.cf as { colo?: string; country?: string } | undefined;
      const colo = cf?.colo || 'LOCAL';

      if (
        request.method === 'POST' &&
        url.pathname.startsWith('/_modern/mf/service/')
      ) {
        const start = performance.now();
        const provider =
          (serviceProviderModule as { default?: any }).default ||
          (serviceProviderModule as any);
        const serviceRes: Response | undefined = await provider.handle(
          request,
          {
            work: {
              track<T>(promise: Promise<T>): Promise<T> {
                ctx.waitUntil(promise.catch(() => {}));
                return promise;
              },
            },
          },
        );
        if (serviceRes) {
          const dur = (performance.now() - start).toFixed(2);
          const cacheStatus =
            serviceRes.headers.get('x-mf-bridge-cache') || 'none';
          return withHeaders(serviceRes, {
            ...CORS_HEADERS,
            'x-edge-producer-colo': colo,
            'x-edge-producer-version': version,
            'server-timing': `rsc-producer;dur=${dur};desc="${version}@${colo}", rsc-cache;desc="${cacheStatus}"`,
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
          'x-edge-producer-version': version,
          'cache-control': isImmutable
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=60, stale-while-revalidate=300',
        });
      }

      return new Response(
        JSON.stringify(
          {
            service: `rsc_products_${version}`,
            mode: 'rsc',
            version,
            colo,
            manifest: `${url.origin}/mf-manifest.json`,
            serviceEndpoint: `${url.origin}/_modern/mf/service/ProductList`,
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
}
