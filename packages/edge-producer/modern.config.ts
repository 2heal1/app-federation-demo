import { appTools, defineConfig } from '@modern-js/app-tools';

const producerOrigin = (
  process.env.DEMO_EDGE_PRODUCER_ORIGIN ||
  'https://app-federation-edge-producer.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

export default defineConfig({
  html: {
    title: 'Edge Pulse Producer · Service App SSR',
  },
  server: {
    port: 4321,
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
  moduleFederation: {
    name: 'edge_pulse_producer',
    config: {
      name: 'edge_pulse_producer',
      filename: 'remoteEntry.js',
      exposes: {
        './EdgePulseApp': './src/exports/EdgePulseApp.tsx',
      },
      shared: {
        react: { singleton: true },
        'react-dom': { singleton: true },
      },
    },
    serviceProvider: {
      origin: producerOrigin,
      cache: {
        maxAgeMs: 15_000,
      },
    },
  },
  plugins: [appTools()],
});
