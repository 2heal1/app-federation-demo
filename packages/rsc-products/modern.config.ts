import { appTools, defineConfig } from '@modern-js/app-tools';

const version = process.env.DEMO_VERSION === 'v2' ? 'v2' : 'v1';
const containerName = `rsc_products_${version}`;
const defaultOrigin =
  version === 'v2'
    ? 'https://app-federation-rsc-products-v2.hanric-zhang.workers.dev'
    : 'https://app-federation-rsc-products-v1.hanric-zhang.workers.dev';
const producerOrigin = (
  process.env.DEMO_RSC_PRODUCER_ORIGIN || defaultOrigin
).replace(/\/+$/, '');

export default defineConfig({
  html: {
    title: `RSC Products Producer (${version})`,
  },
  server: {
    port: version === 'v2' ? 4332 : 4331,
    ssr: false,
    rsc: true,
  },
  deploy: {
    worker: {
      ssr: true,
    },
  },
  output: {
    assetPrefix: `${producerOrigin}/`,
    polyfill: 'off',
    distPath: {
      root: `dist-${version}`,
    },
  },
  performance: {
    buildCache: false,
  },
  source: {
    define: {
      'process.env.DEMO_VERSION': JSON.stringify(version),
      'process.env.DEMO_PRODUCER_ORIGIN': JSON.stringify(producerOrigin),
    },
  },
  moduleFederation: {
    name: containerName,
    config: {
      name: containerName,
      filename: 'remoteEntry.js',
      dts: false,
      exposes: {
        './ProductList': './src/exports/ProductList.tsx',
      },
      shared: {
        react: { singleton: true, requiredVersion: '^19.0.0' },
        'react-dom': { singleton: true, requiredVersion: '^19.0.0' },
        'react-dom/client': { singleton: true, requiredVersion: '^19.0.0' },
      },
      experiments: {
        externalRuntime: true,
      },
    },
    serviceProvider: {
      origin: producerOrigin,
      cache: {
        maxAgeMs: 60_000,
      },
    },
  },
  plugins: [appTools()],
});
