import { appTools, defineConfig } from '@modern-js/app-tools';

const productsV1Origin = (
  process.env.DEMO_RSC_PRODUCTS_V1_ORIGIN ||
  'https://app-federation-rsc-products-v1.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

const productsV2Origin = (
  process.env.DEMO_RSC_PRODUCTS_V2_ORIGIN ||
  'https://app-federation-rsc-products-v2.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

const reviewsOrigin = (
  process.env.DEMO_SSR_REVIEWS_ORIGIN ||
  'https://app-federation-ssr-reviews.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

const classicHostOrigin = (
  process.env.DEMO_CLASSIC_HOST_ORIGIN ||
  'https://app-federation-classic-host.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

export default defineConfig({
  html: {
    title: 'Cached Components · Modern.js Edge RSC Service App',
    meta: {
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
    },
  },
  server: {
    port: 4334,
    ssr: { mode: 'stream' },
    rsc: {
      environments: {
        server: 'workerSSR',
        client: 'client',
      },
    } as any,
  },
  deploy: {
    worker: {
      ssr: true,
    },
  },
  output: {
    assetPrefix: '/',
  },
  performance: {
    buildCache: false,
  },
  source: {
    define: {
      'process.env.DEMO_RSC_PRODUCTS_V1_ORIGIN': JSON.stringify(productsV1Origin),
      'process.env.DEMO_RSC_PRODUCTS_V2_ORIGIN': JSON.stringify(productsV2Origin),
      'process.env.DEMO_SSR_REVIEWS_ORIGIN': JSON.stringify(reviewsOrigin),
      'process.env.DEMO_CLASSIC_HOST_ORIGIN': JSON.stringify(classicHostOrigin),
    },
  },
  moduleFederation: {
    name: 'rsc_playground_host',
    config: {
      name: 'rsc_playground_host',
      dts: false,
      remotes: {
        rsc_products_v1: `rsc_products_v1@${productsV1Origin}/mf-manifest.json`,
        rsc_products_v2: `rsc_products_v2@${productsV2Origin}/mf-manifest.json`,
        ssr_reviews: `ssr_reviews@${reviewsOrigin}/mf-manifest.json`,
      },
      runtimePlugins: ['./src/edge-manifest-plugin.ts'],
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    },
  },
  plugins: [appTools()],
});
