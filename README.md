# App Federation Demo · Dynamic Application Discovery

Live end-to-end demo showcasing **Module Federation Deployment SDK** (`@module-federation/sdk`) + **Modern.js Dynamic Application Discovery** (`moduleFederation.discovery`) with **Streaming SSR** and **multi-layer nested remote apps**.

## Live URLs

- **Deployment Console (Cloudflare Workers + KV + Static Assets)**: https://app-federation-demo.hanric-zhang.workers.dev
- **Dynamic Consumer Host (Vercel Node.js Streaming SSR)**: https://app-federation-consumer.vercel.app

## Architecture

| Package | Role | Hosting |
| :--- | :--- | :--- |
| `packages/control-plane` | Deployment Platform API using `@module-federation/sdk` (`computeDeploymentSnapshot`) + Cloudflare KV + CORS remote asset serving | Cloudflare Workers + KV |
| `packages/shell` | Deployment Console UI (version switching, `full` vs `layered` delivery, custom `mf-manifest.json` URL inspection, live iframe preview & telemetry) | Cloudflare Workers Static Assets |
| `packages/consumer` | Modern.js host with **0 static remotes** (`moduleFederation.discovery: './src/discovery.ts'`) + Streaming SSR | Vercel Node.js Function |
| `packages/remote` | Layer 1 federated remote (`WeatherApplication`, `AirQualityApp`), built as `v1` & `v2` | Cloudflare Workers Static Assets (`/remotes/provider/{v1,v2}/`) |
| `packages/nested-remote` | Layer 2 nested federated remote (`WindApplication`), built as `v1` & `v2` | Cloudflare Workers Static Assets (`/remotes/nested/{v1,v2}/`) |

## Local Development

```bash
pnpm install
pnpm dev
```

- Console: http://localhost:4300
- Consumer (SSR): http://localhost:4308
- Control Plane (Wrangler local KV): http://localhost:4306

## Production Build & CI Deployment

```bash
pnpm build:deploy
```

Pushing to `main` automatically builds all artifacts and deploys:
1. `packages/control-plane` (Worker + `shell` UI + `remote` v1/v2 + `nested-remote` v1/v2) → Cloudflare Workers
2. `packages/consumer/.vercel/output` (prebuilt Modern.js SSR) → Vercel
