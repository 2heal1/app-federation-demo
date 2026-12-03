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

const rscHostOrigin = (
  process.env.DEMO_RSC_HOST_ORIGIN ||
  'https://app-federation-rsc-host.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

export default defineConfig({
  html: {
    title: 'Classic Non-RSC Host · Mixed RSC + SSR Service Apps',
    meta: {
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
    },
  },
  server: {
    port: 4335,
    ssr: { mode: 'stream', forceCSR: true },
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
      'process.env.DEMO_RSC_HOST_ORIGIN': JSON.stringify(rscHostOrigin),
    },
  },
  moduleFederation: {
    name: 'classic_mixed_host',
    config: {
      name: 'classic_mixed_host',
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
