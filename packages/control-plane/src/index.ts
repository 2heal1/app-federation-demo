import {
  SNAPSHOT_EXPIRED_CODE,
  childSourceKey,
  computeDeploymentSnapshot,
  type DeploymentSnapshot,
  type Manifest,
} from '@module-federation/sdk';
import { BUILD_ID } from './build-id';

interface Env {
  ASSETS: Fetcher;
  DEPLOYMENTS_KV: KVNamespace;
  CONSUMER_ORIGIN?: string;
  LOCAL_PROVIDER_V1?: string;
  LOCAL_PROVIDER_V2?: string;
  LOCAL_NESTED_V1?: string;
  LOCAL_NESTED_V2?: string;
}

interface PlatformAppConfig {
  id: string;
  title: string;
  enabled: boolean;
  route: string;
  sourceKind?: 'registry' | 'url';
  producerName?: string;
  version?: string;
  manifestUrl: string;
  expose: string;
  render?: 'bridge' | 'component';
  childrenMode: 'dynamic' | 'none';
  childrenSource?: string;
  childrenDelivery?: 'full' | 'layered';
  props?: Record<string, string>;
}

interface PortalPlatformConfig {
  consumer: string;
  applications: PlatformAppConfig[];
}

interface ChildPlatformConfig {
  consumer: string;
  consumerManifestUrl?: string;
  applications: PlatformAppConfig[];
}

interface StoredSnapshot extends DeploymentSnapshot {
  childDeliveryByKey?: Record<string, 'full' | 'layered'>;
}

interface DiscoveryLogEntry {
  id: string;
  time: string;
  env: string;
  source: string;
  pathname: string;
  basename: string;
  status: number;
  sid?: string;
  deliveryMode?: string;
  returnedRoutes: Array<{
    route: string;
    moduleName: string;
    expose: string;
    discoverChildren: boolean;
  }>;
  bundledChildren: Array<{
    key: string;
    consumer: string;
    routes: string[];
  }>;
  moduleInfoKeys: string[];
}

interface PersistedState {
  version: 1;
  buildId?: string;
  origin: string;
  configs: {
    portal: PortalPlatformConfig;
    children: Record<string, ChildPlatformConfig>;
  };
  snapshots: {
    portal: StoredSnapshot | null;
    children: Record<string, StoredSnapshot>;
  };
}

const KV_STATE_KEY = 'demo:deployments:state:v1';
const discoveryLogs: DiscoveryLogEntry[] = [];

const CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, HEAD, OPTIONS',
  'access-control-allow-headers': 'Content-Type',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function normalizeExpose(expose: string): string {
  const trimmed = String(expose || '').trim();
  if (!trimmed || trimmed === '.') return '.';
  return trimmed.startsWith('./')
    ? trimmed
    : `./${trimmed.replace(/^\/+/, '')}`;
}

function makeSid(sourceName: string): string {
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${sourceName}-${Date.now().toString(36)}-${suffix}`;
}

function getRegistry(origin: string, env: Env) {
  const providerV1 =
    env.LOCAL_PROVIDER_V1 ||
    `${origin}/remotes/provider/v1/static/mf-manifest.json`;
  const providerV2 =
    env.LOCAL_PROVIDER_V2 ||
    `${origin}/remotes/provider/v2/static/mf-manifest.json`;
  const nestedV1 =
    env.LOCAL_NESTED_V1 ||
    `${origin}/remotes/nested/v1/static/mf-manifest.json`;
  const nestedV2 =
    env.LOCAL_NESTED_V2 ||
    `${origin}/remotes/nested/v2/static/mf-manifest.json`;

  return {
    presets: {
      providerV1,
      providerV2,
      nested: nestedV1,
      nestedV2,
      consumerOrigin: env.CONSUMER_ORIGIN || 'http://localhost:4308',
    },
    registry: [
      {
        name: 'lab_provider',
        versions: [
          { version: 'v1', manifestUrl: providerV1 },
          { version: 'v2', manifestUrl: providerV2 },
        ],
      },
      {
        name: 'lab_nested',
        versions: [
          { version: 'v1', manifestUrl: nestedV1 },
          { version: 'v2', manifestUrl: nestedV2 },
        ],
      },
    ],
  };
}

function createDefaultConfigs(origin: string, env: Env): PersistedState['configs'] {
  const { presets } = getRegistry(origin, env);
  return {
    portal: {
      consumer: 'lab_dynamic_consumer',
      applications: [
        {
          id: 'air',
          title: 'Air Quality',
          enabled: true,
          route: 'air/*',
          sourceKind: 'registry',
          producerName: 'lab_provider',
          version: 'v1',
          manifestUrl: presets.providerV1,
          expose: './AirQualityApp',
          childrenMode: 'none',
          childrenDelivery: 'full',
          props: {},
        },
        {
          id: 'weather',
          title: 'Weather Portal',
          enabled: true,
          route: 'weather/*',
          sourceKind: 'registry',
          producerName: 'lab_provider',
          version: 'v1',
          manifestUrl: presets.providerV1,
          expose: './WeatherApplication',
          childrenMode: 'dynamic',
          childrenSource: 'weather-children',
          childrenDelivery: 'full',
          props: { label: 'Hangzhou · Dynamic Portal' },
        },
      ],
    },
    children: {
      'weather-children': {
        consumer: 'lab_provider',
        consumerManifestUrl: presets.providerV1,
        applications: [
          {
            id: 'wind',
            title: 'Wind App',
            enabled: true,
            route: 'wind/*',
            sourceKind: 'registry',
            producerName: 'lab_nested',
            version: 'v1',
            manifestUrl: presets.nested,
            expose: './WindApplication',
            childrenMode: 'none',
            props: { station: 'West Lake Ridge' },
          },
        ],
      },
    },
  };
}

function createManifestLoader(origin: string, env: Env) {
  return async function loadManifest(
    manifestUrl: string,
    signal?: AbortSignal,
  ): Promise<Manifest> {
    const trimmed = manifestUrl.trim();
    const parsed = new URL(trimmed);

    // Avoid Worker self-fetch loops when reading manifests hosted in our own Static Assets.
    if (
      parsed.origin === origin &&
      parsed.pathname.startsWith('/remotes/') &&
      env.ASSETS
    ) {
      const assetRes = await env.ASSETS.fetch(new Request(trimmed));
      if (!assetRes.ok) {
        throw new Error(
          `Failed to load local static manifest "${trimmed}": HTTP ${assetRes.status}`,
        );
      }
      return (await assetRes.json()) as Manifest;
    }

    const res = await fetch(trimmed, {
      signal,
      headers: { accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(
        `Failed to fetch manifest from "${trimmed}": HTTP ${res.status}`,
      );
    }
    return (await res.json()) as Manifest;
  };
}

async function computeSourceSnapshot(
  sourceName: string,
  config: PortalPlatformConfig | ChildPlatformConfig,
  childrenConfigs: Record<string, ChildPlatformConfig> | undefined,
  origin: string,
  env: Env,
): Promise<StoredSnapshot> {
  const sid = makeSid(sourceName);
  const enabledApps = (config.applications || []).filter(app => app.enabled);
  const loadManifest = createManifestLoader(origin, env);

  const sdkApps = enabledApps.map(app => {
    const childSourceName = app.childrenSource;
    const childCfg =
      app.childrenMode === 'dynamic' && childSourceName
        ? childrenConfigs?.[childSourceName]
        : undefined;
    const hasEnabledChildren = Boolean(
      childCfg?.applications?.some(child => child.enabled),
    );

    return {
      manifestUrl: app.manifestUrl.trim(),
      route: app.route,
      expose: normalizeExpose(app.expose),
      ...(app.props && Object.keys(app.props).length
        ? { props: { ...app.props } }
        : {}),
      ...(app.render ? { render: app.render } : {}),
      children:
        hasEnabledChildren && childSourceName
          ? { source: childSourceName }
          : (false as const),
    };
  });

  const snapshot = await computeDeploymentSnapshot(
    {
      consumer: config.consumer,
      ...('consumerManifestUrl' in config && config.consumerManifestUrl
        ? { consumerManifestUrl: config.consumerManifestUrl }
        : {}),
      sid,
      applications: sdkApps,
    },
    { loadManifest },
  );

  // Map per-child delivery preference ('full' vs 'layered') keyed by SDK childSourceKey.
  const childDeliveryByKey: Record<string, 'full' | 'layered'> = {};
  for (const [key, ref] of Object.entries(snapshot.sources || {})) {
    const matchingApp = enabledApps.find(
      app =>
        app.childrenMode === 'dynamic' &&
        app.childrenSource === ref.source &&
        app.manifestUrl.trim() === ref.producerManifestUrl,
    );
    childDeliveryByKey[key] =
      matchingApp?.childrenDelivery === 'layered' ? 'layered' : 'full';
  }

  return {
    ...snapshot,
    childDeliveryByKey,
  };
}

async function recomputeAllSnapshots(
  configs: PersistedState['configs'],
  origin: string,
  env: Env,
): Promise<PersistedState['snapshots']> {
  const children: Record<string, StoredSnapshot> = {};
  for (const [childName, childCfg] of Object.entries(configs.children || {})) {
    children[childName] = await computeSourceSnapshot(
      childName,
      childCfg,
      undefined,
      origin,
      env,
    );
  }
  const portal = await computeSourceSnapshot(
    'portal',
    configs.portal,
    configs.children,
    origin,
    env,
  );
  return { portal, children };
}

async function loadOrInitState(
  origin: string,
  env: Env,
): Promise<PersistedState> {
  const raw = await env.DEPLOYMENTS_KV.get(KV_STATE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as PersistedState;
      if (
        parsed?.version === 1 &&
        parsed.origin === origin &&
        parsed.snapshots?.portal
      ) {
        if (parsed.buildId === BUILD_ID) {
          return parsed;
        }
        // New remote artifacts were deployed: preserve saved configs and recompute snapshots
        // against the newly built mf-manifest.json files so chunk hashes never go stale.
        try {
          const refreshed: PersistedState = {
            version: 1,
            buildId: BUILD_ID,
            origin,
            configs: parsed.configs,
            snapshots: await recomputeAllSnapshots(parsed.configs, origin, env),
          };
          await env.DEPLOYMENTS_KV.put(KV_STATE_KEY, JSON.stringify(refreshed));
          return refreshed;
        } catch {
          // Fall through to default re-initialization if a saved external URL is unreachable.
        }
      }
    } catch {
      // Fall through to clean re-initialization.
    }
  }

  const configs = createDefaultConfigs(origin, env);
  const snapshots = await recomputeAllSnapshots(configs, origin, env);
  const initial: PersistedState = {
    version: 1,
    buildId: BUILD_ID,
    origin,
    configs,
    snapshots,
  };
  await env.DEPLOYMENTS_KV.put(KV_STATE_KEY, JSON.stringify(initial));
  return initial;
}

function computeEffectiveDelivery(portal: StoredSnapshot | null) {
  const deliveries = Object.values(portal?.childDeliveryByKey || {});
  return {
    mode: deliveries.includes('layered') ? ('layered' as const) : ('full' as const),
    hasNestedChildren: deliveries.length > 0,
  };
}

function buildDeliveryPayload(
  snapshot: StoredSnapshot,
  state: PersistedState,
) {
  const bundledChildren: Record<string, DeploymentSnapshot> = {};
  let hasBundled = false;

  for (const [key, childRef] of Object.entries(snapshot.sources || {})) {
    const delivery = snapshot.childDeliveryByKey?.[key] || 'full';
    if (delivery !== 'full') continue;
    const childSnap = state.snapshots.children[childRef.source];
    if (childSnap) {
      const { childDeliveryByKey: _ignored, ...cleanChild } = childSnap;
      bundledChildren[key] = cleanChild;
      hasBundled = true;
    }
  }

  const effective = computeEffectiveDelivery(state.snapshots.portal);
  return {
    version: 1 as const,
    consumer: snapshot.consumer,
    ...(snapshot.consumerManifestUrl
      ? { consumerManifestUrl: snapshot.consumerManifestUrl }
      : {}),
    sid: snapshot.sid,
    deliveryMode: effective.mode,
    partialRoot: false,
    routes: snapshot.routes,
    moduleInfo: snapshot.moduleInfo,
    sources: snapshot.sources,
    ...(hasBundled ? { bundledChildren } : {}),
  };
}

function serializeState(state: PersistedState, origin: string, env: Env) {
  const { registry, presets } = getRegistry(origin, env);
  const portalActive = state.snapshots.portal;
  const computed = computeEffectiveDelivery(portalActive);

  const childrenState: Record<string, unknown> = {};
  for (const [name, cfg] of Object.entries(state.configs.children || {})) {
    const active = state.snapshots.children[name] || null;
    childrenState[name] = {
      config: cfg,
      active: active
        ? {
            sid: active.sid,
            routes: active.routes,
            moduleInfoKeys: Object.keys(active.moduleInfo || {}),
          }
        : null,
    };
  }

  return {
    computedDelivery: computed,
    registry,
    presets,
    sources: {
      portal: {
        config: state.configs.portal,
        active: portalActive
          ? {
              sid: portalActive.sid,
              deliveryMode: computed.mode,
              routes: portalActive.routes,
              childDeliveryByKey: portalActive.childDeliveryByKey,
              moduleInfoKeys: Object.keys(portalActive.moduleInfo || {}),
            }
          : null,
      },
      children: childrenState,
    },
    logs: discoveryLogs.slice(0, 60),
  };
}

function handleBridgeWeather(url: URL): Response {
  const kind = url.searchParams.get('kind') || 'air';
  if (kind === 'air') {
    return jsonResponse({
      city: 'Hangzhou',
      aqi: 38,
      category: 'Good',
      pm25: 12,
      pm10: 24,
      o3: 68,
      advisory: 'Fresh lakeside breeze — ideal for outdoor walks.',
      updatedAt: new Date().toISOString(),
    });
  }
  return jsonResponse({
    city: 'Hangzhou',
    temperature: 26,
    condition: 'Partly cloudy',
    source: 'Cloudflare Worker Edge API',
    updatedAt: new Date().toISOString(),
  });
}

function handleBridgeData(url: URL): Response {
  const day = url.searchParams.get('day') || 'today';
  return jsonResponse({
    day,
    outlook:
      'Clear visibility with light NNW breeze along West Lake. UV peaks around 13:00.',
    detail: `Served live from Cloudflare Workers Edge (${new Date().toISOString()})`,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = url.origin;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    // Serve federated remote static assets with permissive CORS headers.
    if (url.pathname.startsWith('/remotes/')) {
      const assetRes = await env.ASSETS.fetch(request);
      const contentType = assetRes.headers.get('content-type') || '';
      const expectsNonHtml = /\.(?:js|mjs|cjs|css|json|svg|png|jpg|webp|woff2?)$/i.test(
        url.pathname,
      );
      if (expectsNonHtml && contentType.includes('text/html')) {
        return new Response('Remote asset not found', {
          status: 404,
          headers: { ...CORS_HEADERS, 'content-type': 'text/plain; charset=utf-8' },
        });
      }
      const headers = new Headers(assetRes.headers);
      for (const [k, v] of Object.entries(CORS_HEADERS)) {
        headers.set(k, v);
      }
      if (url.pathname.endsWith('mf-manifest.json')) {
        headers.set('cache-control', 'no-cache');
      }
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }

    // Sample weather data APIs for remote data loaders (SSR + CSR).
    if (url.pathname === '/weather') {
      return jsonResponse({
        temperature: 26,
        condition: 'Partly cloudy',
        source: 'Cloudflare Worker Edge API',
        requestId: Date.now(),
      });
    }
    if (url.pathname === '/bridge-weather') {
      return handleBridgeWeather(url);
    }
    if (url.pathname === '/bridge-data') {
      return handleBridgeData(url);
    }
    if (url.pathname === '/bridge-data/cancel') {
      return jsonResponse({ ok: true });
    }

    // Deployment platform control-plane & discovery endpoints.
    if (url.pathname.startsWith('/_lab/deployments/')) {
      try {
        if (
          request.method === 'GET' &&
          url.pathname === '/_lab/deployments/inspect'
        ) {
          const manifestUrl = (url.searchParams.get('manifestUrl') || '').trim();
          if (!manifestUrl) {
            return jsonResponse({ error: 'manifestUrl is required' }, 400);
          }
          const loadManifest = createManifestLoader(origin, env);
          const manifest = await loadManifest(manifestUrl, request.signal);
          const exposes = (manifest.exposes || []).map(item => ({
            path: normalizeExpose(item.path || item.name || ''),
            name: item.name || item.path || '',
            ...('render' in item && item.render ? { render: item.render } : {}),
          }));
          return jsonResponse({
            manifestUrl,
            name: manifest.name,
            buildVersion: manifest.metaData?.buildInfo?.buildVersion || '',
            exposes,
          });
        }

        const state = await loadOrInitState(origin, env);

        if (
          request.method === 'GET' &&
          url.pathname === '/_lab/deployments/state'
        ) {
          return jsonResponse(serializeState(state, origin, env));
        }

        if (
          request.method === 'POST' &&
          url.pathname === '/_lab/deployments/logs/clear'
        ) {
          discoveryLogs.length = 0;
          return jsonResponse({ ok: true, logs: [] });
        }

        if (
          request.method === 'POST' &&
          url.pathname === '/_lab/deployments/reset'
        ) {
          const configs = createDefaultConfigs(origin, env);
          const snapshots = await recomputeAllSnapshots(configs, origin, env);
          discoveryLogs.length = 0;
          const next: PersistedState = {
            version: 1,
            buildId: BUILD_ID,
            origin,
            configs,
            snapshots,
          };
          await env.DEPLOYMENTS_KV.put(KV_STATE_KEY, JSON.stringify(next));
          return jsonResponse(serializeState(next, origin, env));
        }

        if (
          request.method === 'POST' &&
          url.pathname === '/_lab/deployments/publish'
        ) {
          const body = (await request.json().catch(() => ({}))) as {
            portal?: PortalPlatformConfig;
            children?: Record<string, ChildPlatformConfig>;
            source?: string;
            config?: ChildPlatformConfig;
          };

          if (body.portal) {
            const nextChildren = body.children || state.configs.children;
            for (const [childName, childCfg] of Object.entries(nextChildren)) {
              const parentApp = (body.portal.applications || []).find(
                app => app.childrenSource === childName,
              );
              const alignedCfg: ChildPlatformConfig = {
                ...childCfg,
                ...(parentApp?.manifestUrl
                  ? { consumerManifestUrl: parentApp.manifestUrl }
                  : {}),
              };
              const prevCfg = state.configs.children[childName];
              if (
                !prevCfg ||
                !state.snapshots.children[childName] ||
                JSON.stringify(alignedCfg) !== JSON.stringify(prevCfg)
              ) {
                state.snapshots.children[childName] =
                  await computeSourceSnapshot(
                    childName,
                    alignedCfg,
                    undefined,
                    origin,
                    env,
                  );
                state.configs.children[childName] = alignedCfg;
              }
            }

            state.snapshots.portal = await computeSourceSnapshot(
              'portal',
              body.portal,
              state.configs.children,
              origin,
              env,
            );
            state.configs.portal = body.portal;
            await env.DEPLOYMENTS_KV.put(KV_STATE_KEY, JSON.stringify(state));
            return jsonResponse(serializeState(state, origin, env));
          }

          if (body.source && body.config && body.source !== 'portal') {
            state.snapshots.children[body.source] = await computeSourceSnapshot(
              body.source,
              body.config,
              undefined,
              origin,
              env,
            );
            state.configs.children[body.source] = body.config;
            await env.DEPLOYMENTS_KV.put(KV_STATE_KEY, JSON.stringify(state));
            return jsonResponse(serializeState(state, origin, env));
          }

          return jsonResponse({ error: 'Invalid publish payload.' }, 400);
        }

        if (
          request.method === 'GET' &&
          url.pathname === '/_lab/deployments/discover'
        ) {
          const source = url.searchParams.get('source') || 'portal';
          const pathname = url.searchParams.get('pathname') || '/';
          const basename = url.searchParams.get('basename') || '/';
          const expectedSid = url.searchParams.get('expectedSid') || undefined;
          const envLabel = url.searchParams.get('env') || 'browser';

          const active =
            source === 'portal'
              ? state.snapshots.portal
              : state.snapshots.children[source];

          if (!active) {
            return jsonResponse(
              { error: `Unknown deployment source "${source}".` },
              404,
            );
          }

          if (expectedSid && active.sid && expectedSid !== active.sid) {
            return jsonResponse(
              {
                error: `Deployment source "${source}" expired: expected "${expectedSid}", active is "${active.sid}".`,
                code: SNAPSHOT_EXPIRED_CODE,
                source,
                expectedSid,
                receivedSid: active.sid,
              },
              409,
            );
          }

          const payload = buildDeliveryPayload(active, state);
          discoveryLogs.unshift({
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            time: new Date().toISOString(),
            env: envLabel,
            source,
            pathname,
            basename,
            status: 200,
            sid: payload.sid,
            deliveryMode: payload.deliveryMode,
            returnedRoutes: payload.routes.map(r => ({
              route: r.route,
              moduleName: r.moduleName,
              expose: r.expose,
              discoverChildren: r.discoverChildren,
            })),
            bundledChildren: Object.entries(payload.bundledChildren || {}).map(
              ([key, snap]) => ({
                key,
                consumer: snap.consumer,
                routes: snap.routes.map(r => `${r.route} -> ${r.moduleName}`),
              }),
            ),
            moduleInfoKeys: Object.keys(payload.moduleInfo || {}),
          });
          if (discoveryLogs.length > 60) discoveryLogs.length = 60;

          return jsonResponse(payload, 200);
        }

        return jsonResponse({ error: 'Not found' }, 404);
      } catch (error) {
        return jsonResponse(
          { error: error instanceof Error ? error.message : String(error) },
          400,
        );
      }
    }

    // Default: serve shell console SPA static assets.
    return env.ASSETS.fetch(request);
  },
};

export { childSourceKey };
