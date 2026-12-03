import {
  createEdgeBridgeServiceIngressMiddleware,
  registerServiceConfig,
} from '@modern-js/plugin-module-federation/service';

interface Env {
  ASSETS: Fetcher;
  DEPLOYMENTS_KV: KVNamespace;
  RSC_PRODUCTS_V1: Fetcher;
  RSC_PRODUCTS_V2: Fetcher;
  RSC_PRODUCTS_V1_ORIGIN?: string;
  RSC_PRODUCTS_V2_ORIGIN?: string;
}

interface DemoControlState {
  productVersion: 'v1' | 'v2';
  delayMs: number;
  cacheEpoch: number;
}

const KV_KEY = 'edge-rsc-playground-state-v1';
const STATE_COOKIE = 'mf_edge_rsc_state';

const DEFAULT_STATE: DemoControlState = {
  productVersion: 'v1',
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
let isolateStateCache: { state: DemoControlState; expiresAt: number } | undefined;

let activeBindings: {
  v1?: Fetcher;
  v2?: Fetcher;
  v1Origin: string;
  v2Origin: string;
} = {
  v1Origin: 'https://app-federation-rsc-products-v1.hanric-zhang.workers.dev',
  v2Origin: 'https://app-federation-rsc-products-v2.hanric-zhang.workers.dev',
};

function sanitizeState(raw: unknown): DemoControlState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    productVersion: obj.productVersion === 'v2' ? 'v2' : 'v1',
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

function readCookieState(request: Request): DemoControlState | undefined {
  const rawCookie = request.headers.get('cookie');
  if (!rawCookie) return undefined;
  for (const part of rawCookie.split(';')) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(`${STATE_COOKIE}=`)) continue;
    try {
      const parsed = JSON.parse(
        decodeURIComponent(trimmed.slice(STATE_COOKIE.length + 1)),
      );
      return sanitizeState(parsed);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function makeStateCookie(state: DemoControlState): string {
  return `${STATE_COOKIE}=${encodeURIComponent(JSON.stringify(state))}; Path=/; Max-Age=3600; SameSite=Lax`;
}

async function readState(
  env: Env,
  request: Request,
  forceKvSync = false,
): Promise<{ state: DemoControlState; setCookie?: string }> {
  if (!forceKvSync) {
    const fromCookie = readCookieState(request);
    if (fromCookie) return { state: fromCookie };
    if (isolateStateCache && Date.now() < isolateStateCache.expiresAt) {
      return { state: isolateStateCache.state };
    }
  }
  try {
    const stored = await env.DEPLOYMENTS_KV.get(KV_KEY, {
      type: 'json',
      cacheTtl: 60,
    });
    if (stored) {
      const state = sanitizeState(stored);
      isolateStateCache = { state, expiresAt: Date.now() + 15_000 };
      return { state, setCookie: makeStateCookie(state) };
    }
  } catch {
    // Fallback to default state if KV is unavailable.
  }
  return { state: { ...DEFAULT_STATE } };
}

function resolveBindingByRemote(remoteName: string): Fetcher | undefined {
  if (remoteName === 'rsc_products_v1') return activeBindings.v1;
  if (remoteName === 'rsc_products_v2') return activeBindings.v2;
  return undefined;
}

function resolveBindingByUrl(targetUrl: string): Fetcher | undefined {
  if (activeBindings.v1 && targetUrl.startsWith(activeBindings.v1Origin)) {
    return activeBindings.v1;
  }
  if (activeBindings.v2 && targetUrl.startsWith(activeBindings.v2Origin)) {
    return activeBindings.v2;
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
      v1Origin: (
        env.RSC_PRODUCTS_V1_ORIGIN ||
        'https://app-federation-rsc-products-v1.hanric-zhang.workers.dev'
      ).replace(/\/+$/, ''),
      v2Origin: (
        env.RSC_PRODUCTS_V2_ORIGIN ||
        'https://app-federation-rsc-products-v2.hanric-zhang.workers.dev'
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

    // 2. Live Edge (0-hop Service Binding) vs Center Region (Vercel) Speed Comparison
    if (url.pathname === '/_edge/compare') {
      const { state } = await readState(env, request, false);
      const binding =
        state.productVersion === 'v2' ? env.RSC_PRODUCTS_V2 : env.RSC_PRODUCTS_V1;
      const origin =
        state.productVersion === 'v2'
          ? activeBindings.v2Origin
          : activeBindings.v1Origin;
      const serviceUrl = `${origin}/_modern/mf/service/ProductList`;

      const edgeStart = performance.now();
      const edgeRes = await binding.fetch(serviceUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          protocol: 'module-federation/bridge-ssr/producer/v1',
          request: {
            instanceId: 'edge-compare',
            identifierPrefix: 'cmp-',
            url: `${url.origin}/cached-components`,
            acceptMode: 'html+flight',
            props: {
              category: 'all',
              delayMs: 0,
              cacheEpoch: state.cacheEpoch,
              showSeams: true,
            },
          },
        }),
      });
      const edgeText = await edgeRes.text();
      const edgeDur = Math.round((performance.now() - edgeStart) * 10) / 10;

      const centerStart = performance.now();
      const centerRes = await fetch(
        'https://app-federation-consumer.vercel.app/weather/overview',
      );
      await centerRes.text();
      const centerDur = Math.round((performance.now() - centerStart) * 10) / 10;

      return new Response(
        JSON.stringify({
          hostColo,
          edgeRsc: {
            version: state.productVersion,
            producerColo:
              edgeRes.headers.get('x-edge-producer-colo') || hostColo,
            cache: edgeRes.headers.get('x-mf-bridge-cache') || 'none',
            durMs: edgeDur,
            frames: edgeText.trim() ? edgeText.trim().split('\n').length : 0,
          },
          centerNode: {
            region:
              centerRes.headers.get('x-vercel-id')?.split('::').slice(0, 2).join(' -> ') ||
              'iad1',
            durMs: centerDur,
            status: centerRes.status,
          },
        }),
        {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
          },
        },
      );
    }

    // 3. Control Plane API (Cookie instant read + shared DEPLOYMENTS_KV cross-host sync)
    if (url.pathname === '/_control/state') {
      if (request.method === 'GET') {
        const { state } = await readState(env, request, true);
        return new Response(JSON.stringify(state), {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'set-cookie': makeStateCookie(state),
          },
        });
      }
      if (request.method === 'POST') {
        const { state: current } = await readState(env, request, false);
        const patch = (await request.json().catch(() => ({}))) as Partial<DemoControlState>;
        const next = sanitizeState({ ...current, ...patch });
        isolateStateCache = { state: next, expiresAt: Date.now() + 15_000 };
        ctx.waitUntil(
          env.DEPLOYMENTS_KV.put(KV_KEY, JSON.stringify(next)).catch(() => {}),
        );
        return new Response(JSON.stringify(next), {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'set-cookie': makeStateCookie(next),
          },
        });
      }
    }

    // 4. Same-origin Service App ingress (acceptMode:'flight' updates & CSR recovery)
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

    // 5. Edge RSC + Streaming SSR
    const totalStart = performance.now();
    ensureServiceConfig();
    const forceKvSync = url.searchParams.get('sync') === '1';
    const { state, setCookie } = await readState(env, request, forceKvSync);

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
    if (setCookie) headers.set('set-cookie', setCookie);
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
