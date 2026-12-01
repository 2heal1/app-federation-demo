import { appTools, defineConfig } from '@modern-js/app-tools';

const version = process.env.DEMO_VERSION || 'v1';
const defaultPort = version === 'v2' ? 4304 : 4301;
const apiOrigin =
  process.env.DEMO_API_ORIGIN ||
  (process.env.NODE_ENV === 'production'
    ? 'https://app-federation-demo.hanric-zhang.workers.dev'
    : 'http://localhost:4306');

const assetPrefix =
  process.env.DEMO_ASSET_PREFIX ||
  (process.env.NODE_ENV === 'production'
    ? `https://app-federation-demo.hanric-zhang.workers.dev/remotes/provider/${version}/`
    : `http://localhost:${defaultPort}/`);

export default defineConfig({
  html: { title: `Weather Remote (${version}) · App Federation Demo` },
  server: {
    port: Number(process.env.PORT || defaultPort),
    ssr: { mode: 'stream' },
  },
  output: {
    dataUriLimit: 0,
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
      'process.env.MF_LAB_API': apiOrigin,
      'process.env.MF_LAB_VERSION': version,
    },
  },
  tools: {
    svgr: false,
    rspack: config => {
      config.output = {
        ...config.output,
        uniqueName: `demo-remote-${version}`,
        chunkLoadingGlobal: `demo_remote_${version}`,
      };
    },
  },
  plugins: [appTools()],
});
