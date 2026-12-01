import { appTools, defineConfig } from '@modern-js/app-tools';

const apiOrigin =
  process.env.DEMO_API_ORIGIN ||
  (process.env.NODE_ENV === 'production'
    ? 'https://app-federation-demo.hanric-zhang.workers.dev'
    : 'http://localhost:4306');

const consumerOrigin =
  process.env.DEMO_CONSUMER_ORIGIN ||
  (process.env.NODE_ENV === 'production'
    ? 'https://app-federation-consumer.vercel.app'
    : 'http://localhost:4308');

export default defineConfig({
  html: {
    title: 'Dynamic Consumer · App Federation Demo',
    meta: {
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
    },
  },
  server: {
    port: Number(process.env.PORT || 4308),
    ssr: { mode: 'stream', forceCSR: true },
  },
  output: {
    assetPrefix: '/',
  },
  dev: {
    assetPrefix: `${consumerOrigin}/`,
    lazyCompilation: false,
  },
  source: {
    globalVars: {
      'process.env.MF_LAB_API': apiOrigin,
      'process.env.MF_LAB_CONSUMER': consumerOrigin,
    },
  },
  moduleFederation: {
    name: 'lab_dynamic_consumer',
    discovery: './src/discovery.ts',
  },
  plugins: [appTools()],
});
