import { appTools, defineConfig } from '@modern-js/app-tools';

const apiOrigin =
  process.env.DEMO_API_ORIGIN ??
  (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:4306');

const consumerOrigin =
  process.env.DEMO_CONSUMER_ORIGIN ||
  (process.env.NODE_ENV === 'production'
    ? 'https://app-federation-consumer.vercel.app'
    : 'http://localhost:4308');

export default defineConfig({
  html: {
    title: 'App Federation · Dynamic Discovery Console',
    outputStructure: 'flat',
    meta: {
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
    },
  },
  server: {
    port: Number(process.env.PORT || 4300),
    ssr: false,
  },
  output: {
    assetPrefix: '/',
  },
  source: {
    globalVars: {
      'process.env.MF_LAB_API': apiOrigin,
      'process.env.MF_LAB_CONSUMER': consumerOrigin,
    },
  },
  plugins: [appTools()],
});
