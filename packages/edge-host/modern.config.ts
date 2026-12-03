import { appTools, defineConfig } from '@modern-js/app-tools';

const producerOrigin = (
  process.env.DEMO_EDGE_PRODUCER_ORIGIN ||
  'https://app-federation-edge-producer.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

const consoleOrigin = (
  process.env.DEMO_CF_ORIGIN ||
  'https://app-federation-demo.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

const vercelOrigin = (
  process.env.DEMO_VERCEL_ORIGIN ||
  'https://app-federation-consumer.vercel.app'
).replace(/\/+$/, '');

export default defineConfig({
  html: {
    title: 'Edge Service App SSR · Cloudflare Workers Demo',
    meta: {
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
    },
  },
  server: {
    port: 4320,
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
  source: {
    globalVars: {
      'process.env.DEMO_EDGE_PRODUCER_ORIGIN': producerOrigin,
      'process.env.DEMO_CF_ORIGIN': consoleOrigin,
      'process.env.DEMO_VERCEL_ORIGIN': vercelOrigin,
    },
  },
  moduleFederation: {
    name: 'edge_service_host',
    config: {
      name: 'edge_service_host',
      remotes: {
        edge_pulse_producer: `edge_pulse_producer@${producerOrigin}/mf-manifest.json`,
      },
      runtimePlugins: ['./src/edge-manifest-plugin.ts'],
      shared: {
        react: { singleton: true, eager: true },
        'react-dom': { singleton: true, eager: true },
      },
    },
  },
  plugins: [appTools()],
});
