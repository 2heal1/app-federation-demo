import { appTools, defineConfig } from '@modern-js/app-tools';

const producerOrigin = (
  process.env.DEMO_SSR_REVIEWS_ORIGIN ||
  'https://app-federation-ssr-reviews.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

export default defineConfig({
  html: {
    title: 'Classic SSR Reviews Producer',
  },
  server: {
    port: 4333,
    ssr: { mode: 'stream' },
  },
  deploy: {
    worker: {
      ssr: true,
    },
  },
  output: {
    assetPrefix: `${producerOrigin}/`,
  },
  performance: {
    buildCache: false,
  },
  source: {
    define: {
      'process.env.DEMO_SSR_REVIEWS_ORIGIN': JSON.stringify(producerOrigin),
    },
  },
  moduleFederation: {
    name: 'ssr_reviews',
    config: {
      name: 'ssr_reviews',
      filename: 'remoteEntry.js',
      dts: false,
      exposes: {
        './ReviewsV1': './src/exports/ReviewsV1.tsx',
        './ReviewsV2': './src/exports/ReviewsV2.tsx',
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    },
    serviceProvider: {
      origin: producerOrigin,
      cache: {
        maxAgeMs: 30_000,
      },
    },
  },
  plugins: [appTools()],
});
