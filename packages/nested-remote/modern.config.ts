import { appTools, defineConfig } from '@modern-js/app-tools';

const version = process.env.DEMO_VERSION || 'v1';
const defaultPort = version === 'v2' ? 4305 : 4302;
const assetPrefix =
  process.env.DEMO_ASSET_PREFIX ||
  (process.env.NODE_ENV === 'production'
    ? `https://app-federation-demo.hanric-zhang.workers.dev/remotes/nested/${version}/`
    : `http://localhost:${defaultPort}/`);

export default defineConfig({
  html: { title: `Wind Nested Remote (${version}) · App Federation Demo` },
  server: {
    port: Number(process.env.PORT || defaultPort),
    ssr: { mode: 'stream' },
  },
  output: {
    assetPrefix,
  },
  performance: {
    buildCache: false,
  },
  dev: {
    assetPrefix,
    lazyCompilation: false,
  },
  source: {
    globalVars: {
      'process.env.MF_LAB_VERSION': version,
    },
  },
  tools: {
    rspack: config => {
      config.output = {
        ...config.output,
        uniqueName: `demo-nested-${version}`,
        chunkLoadingGlobal: `demo_nested_${version}`,
      };
    },
  },
  plugins: [appTools()],
});
