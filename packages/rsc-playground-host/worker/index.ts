import {
  createEdgeBridgeServiceIngressMiddleware,
  registerServiceConfig,
} from '@modern-js/plugin-module-federation/service';

interface Env {
  ASSETS: Fetcher;
  DEPLOYMENTS_KV: KVNamespace;
  RSC_PRODUCTS_V1: Fetcher;
  RSC_PRODUCTS_V2: Fetcher;
  SSR_REVIEWS: Fetcher;
  RSC_PRODUCTS_V1_ORIGIN?: string;
  RSC_PRODUCTS_V2_ORIGIN?: string;
  SSR_REVIEWS_ORIGIN?: string;
}

interface DemoControlState {
  productVersion: 'v1' | 'v2';
  reviewVersion: 'v1' | 'v2';
  delayMs: number;
  cacheEpoch: number;
}

const KV_KEY = 'edge-rsc-playground-state-v1';

const DEFAULT_STATE: DemoControlState = {
  productVersion: 'v1',
  reviewVersion: 'v1',
  delayMs: 0,
  cacheEpoch: 1,
};

let cachedRequestHandler: any;
let cachedRscPayloadHandler: any;
let cachedHandleAction: any;
let cachedHtmlTemplate: string | undefined;
let cachedIngress:
  | ReturnType<typeof createEdgeBridgeServiceIngressMiddleware>
  | undefined;
let serviceConfigRegistered = false;

let activeBindings: {
  v1?: Fetcher;
  v2?: Fetcher;
  reviews?: Fetcher;
  v1Origin: string;
  v2Origin: string;
  reviewsOrigin: string;
} = {
  v1Origin: 'https://app-federation-rsc-products-v1.hanric-zhang.workers.dev',
  v2Origin: 'https://app-federation-rsc-products-v2.hanric-zhang.workers.dev',
  reviewsOrigin: 'https://app-federation-ssr-reviews.hanric-zhang.workers.dev',
};

function sanitizeState(raw: unknown): DemoControlState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    productVersion: obj.productVersion === 'v2' ? 'v2' : 'v1',
    reviewVersion: obj.reviewVersion === 'v2' ? 'v2' : 'v1',
    delayMs:
      typeof obj.delayMs === 'number' && Number.isFinite(obj.delayMs)
        ? Math.min(Math.max(Math.round(obj.delayMs), 0), 2500)
        : 0,
    cacheEpoch:
      typeof obj.cacheEpoch === 'number' &&
      Number.isInteger(obj.cacheEpoch) &&
      obj.cacheEpoch > 0
        ? obj.cacheEpoch
        : 1,
  };
}

async function readState(env: Env): Promise<DemoControlState> {
  try {
    const stored = await env.DEPLOYMENTS_KV.get(KV_KEY, 'json');
    if (stored) return sanitizeState(stored);
  } catch {
    // Fallback to default state if KV is unavailable.
  }
  return { ...DEFAULT_STATE };
}

function resolveBindingByRemote(remoteName: string): Fetcher | undefined {
  if (remoteName === 'rsc_products_v1') return activeBindings.v1;
  if (remoteName === 'rsc_products_v2') return activeBindings.v2;
  if (remoteName === 'ssr_reviews') return activeBindings.reviews;
  return undefined;
}

function resolveBindingByUrl(targetUrl: string): Fetcher | undefined {
  if (activeBindings.v1 && targetUrl.startsWith(activeBindings.v1Origin)) {
    return activeBindings.v1;
  }
  if (activeBindings.v2 && targetUrl.startsWith(activeBindings.v2Origin)) {
    return activeBindings.v2;
  }
  if (
    activeBindings.reviews &&
    targetUrl.startsWith(activeBindings.reviewsOrigin)
  ) {
    return activeBindings.reviews;
  }
  return undefined;
}

function ensureServiceConfig() {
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
    const binding = resolveBindingByUrl(targetUrl);
    if (binding) {
      return binding.fetch(input as RequestInfo, init);
    }
    return undefined as unknown as Promise<Response>;
  }) as typeof fetch;

  registerServiceConfig('rsc_playground_host', {
    '*': {
      forwardHeaders: ['accept-language', 'x-edge-host-colo'],
      resolveFetch: ({ remoteName }) => {
        const binding = resolveBindingByRemote(remoteName);
        if (!binding) return undefined;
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
    const cf = request.cf as { colo?: string } | undefined;
    const hostColo = cf?.colo || 'LOCAL';

    activeBindings = {
      v1: env.RSC_PRODUCTS_V1,
      v2: env.RSC_PRODUCTS_V2,
      reviews: env.SSR_REVIEWS,
      v1Origin: (
        env.RSC_PRODUCTS_V1_ORIGIN ||
        'https://app-federation-rsc-products-v1.hanric-zhang.workers.dev'
      ).replace(/\/+$/, ''),
      v2Origin: (
        env.RSC_PRODUCTS_V2_ORIGIN ||
        'https://app-federation-rsc-products-v2.hanric-zhang.workers.dev'
      ).replace(/\/+$/, ''),
      reviewsOrigin: (
        env.SSR_REVIEWS_ORIGIN ||
        'https://app-federation-ssr-reviews.hanric-zhang.workers.dev'
      ).replace(/\/+$/, ''),
    };

    // 1. Static Host assets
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

    // 2. Control Plane API (shared DEPLOYMENTS_KV across RSC Host & Classic Host)
    if (url.pathname === '/_control/state') {
      if (request.method === 'GET') {
        const state = await readState(env);
        return new Response(JSON.stringify(state), {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          },
        });
      }
      if (request.method === 'POST') {
        const current = await readState(env);
        const patch = (await request.json().catch(() => ({}))) as Partial<DemoControlState>;
        const next = sanitizeState({ ...current, ...patch });
        await env.DEPLOYMENTS_KV.put(KV_KEY, JSON.stringify(next));
        return new Response(JSON.stringify(next), {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          },
        });
      }
    }

    // 3. Same-origin Service App ingress (used by acceptMode:'flight' updates & CSR recovery)
    if (url.pathname.startsWith('/_modern/mf/service/')) {
      cachedIngress ??= createEdgeBridgeServiceIngressMiddleware(
        () => ({
          '*': {
            forwardHeaders: ['accept-language', 'x-edge-host-colo'],
            resolveFetch: ({ remoteName }) => {
              const binding = resolveBindingByRemote(remoteName);
              if (!binding) return undefined;
              return ((input: RequestInfo | URL, init?: RequestInit) =>
                binding.fetch(input as RequestInfo, init)) as typeof fetch;
            },
          },
        }),
        {
          name: 'rsc_playground_host',
          remotes: [
            {
              name: 'rsc_products_v1',
              entry: `${activeBindings.v1Origin}/mf-manifest.json`,
            },
            {
              name: 'rsc_products_v2',
              entry: `${activeBindings.v2Origin}/mf-manifest.json`,
            },
            {
              name: 'ssr_reviews',
              entry: `${activeBindings.reviewsOrigin}/mf-manifest.json`,
            },
          ],
          plugins: [
            {
              name: 'edge-service-binding-manifest-fetch',
              async fetch(manifestUrl: string, options?: RequestInit) {
                const binding = resolveBindingByUrl(manifestUrl);
                if (binding) return binding.fetch(manifestUrl, options);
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

    // 4. Edge RSC + Streaming SSR
    const totalStart = performance.now();
    ensureServiceConfig();
    const state = await readState(env);

    if (!cachedHtmlTemplate) {
      const htmlRes = await env.ASSETS.fetch(
        new Request(new URL('/html/index/index.html', url.origin)),
      );
      cachedHtmlTemplate = await htmlRes.text();
    }

    if (!cachedRequestHandler) {
      const workerEntry: any = await import('../dist/worker/index.js');
      const mod = workerEntry.default || workerEntry;
      cachedRequestHandler = await (
        workerEntry.requestHandler ?? mod.requestHandler
      );
      cachedRscPayloadHandler = await (
        workerEntry.rscPayloadHandler ?? mod.rscPayloadHandler
      );
      cachedHandleAction = workerEntry.handleAction ?? mod.handleAction;
    }

    const enrichedHeaders = new Headers(request.headers);
    enrichedHeaders.set('x-edge-host-colo', hostColo);
    enrichedHeaders.set('x-demo-product-version', state.productVersion);
    enrichedHeaders.set('x-demo-review-version', state.reviewVersion);
    enrichedHeaders.set('x-demo-delay-ms', String(state.delayMs));
    enrichedHeaders.set('x-demo-cache-epoch', String(state.cacheEpoch));

    const ssrRequest = new Request(request.url, {
      method: request.method,
      headers: enrichedHeaders,
      body:
        request.method === 'GET' || request.method === 'HEAD'
          ? undefined
          : request.body,
    });

    if (request.headers.has('x-rsc-action') && cachedHandleAction) {
      return cachedHandleAction(ssrRequest);
    }

    const handlerOptions = {
      work: {
        track<T>(promise: Promise<T>): Promise<T> {
          ctx.waitUntil(promise.catch(() => {}));
          return promise;
        },
      },
      resource: {
        entryName: 'index',
        route: {
          entryName: 'index',
          urlPath: '/',
          isSSR: true,
          isStream: true,
        },
        routeManifest: {},
        loadableStats: {},
        htmlTemplate: cachedHtmlTemplate,
      },
      config: { ssr: { mode: 'stream' } },
      params: {},
      loaderContext: new Map(),
      onError: console.error,
      onTiming: () => {},
    };

    const response: Response =
      request.headers.has('x-rsc-tree') && cachedRscPayloadHandler
        ? await cachedRscPayloadHandler(ssrRequest, handlerOptions)
        : await cachedRequestHandler(ssrRequest, handlerOptions);

    const dur = (performance.now() - totalStart).toFixed(2);
    const headers = new Headers(response.headers);
    headers.set('x-edge-host-colo', hostColo);
    headers.set('x-demo-product-version', state.productVersion);
    headers.set('cache-control', 'no-store');
    headers.set(
      'server-timing',
      `edge-rsc-host;dur=${dur};desc="${hostColo}:${state.productVersion}"`,
    );

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
