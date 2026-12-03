import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const cfOrigin = (
  process.env.DEMO_CF_ORIGIN ||
  'https://app-federation-demo.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

const vercelOrigin = (
  process.env.DEMO_VERCEL_ORIGIN ||
  'https://app-federation-consumer.vercel.app'
).replace(/\/+$/, '');

const edgeProducerOrigin = (
  process.env.DEMO_EDGE_PRODUCER_ORIGIN ||
  'https://app-federation-edge-producer.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

const edgeHostOrigin = (
  process.env.DEMO_EDGE_HOST_ORIGIN ||
  'https://app-federation-edge-host.hanric-zhang.workers.dev'
).replace(/\/+$/, '');

function run(cmd, args, opts = {}) {
  console.log(`\n▶ ${cmd} ${args.join(' ')}`);
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    cwd: opts.cwd || rootDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      ...opts.env,
    },
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function copyFiltered(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, {
    recursive: true,
    filter: filePath => !filePath.endsWith('.map'),
  });
}

function findShellIndexHtml(distDir) {
  const candidates = [
    path.join(distDir, 'index.html'),
    path.join(distDir, 'html', 'index.html'),
    path.join(distDir, 'html', 'main.html'),
    path.join(distDir, 'html', 'main', 'index.html'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  // Fallback: scan dist/html for first .html file
  const htmlDir = path.join(distDir, 'html');
  if (fs.existsSync(htmlDir)) {
    const entries = fs.readdirSync(htmlDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith('.html')) {
        return path.join(htmlDir, entry.name);
      }
      if (entry.isDirectory()) {
        const nested = path.join(htmlDir, entry.name, 'index.html');
        if (fs.existsSync(nested)) return nested;
      }
    }
  }
  throw new Error(`Could not locate shell index.html under ${distDir}`);
}

console.log('=== App Federation Demo · Production Build ===');
console.log(`Cloudflare Origin : ${cfOrigin}`);
console.log(`Vercel SSR Origin : ${vercelOrigin}`);

const publicDir = path.join(rootDir, 'packages', 'control-plane', 'public');
fs.rmSync(publicDir, { recursive: true, force: true });
fs.mkdirSync(publicDir, { recursive: true });

// 1. Build Layer 1 Remote (v1 & v2) and copy immediately into public/remotes/provider/{v1,v2}
for (const version of ['v1', 'v2']) {
  const remoteDist = path.join(rootDir, 'packages', 'remote', 'dist');
  fs.rmSync(remoteDist, { recursive: true, force: true });
  run('pnpm', ['--filter', '@demo/remote', 'build'], {
    env: {
      DEMO_VERSION: version,
      DEMO_API_ORIGIN: cfOrigin,
      DEMO_ASSET_PREFIX: `${cfOrigin}/remotes/provider/${version}/`,
    },
  });
  copyFiltered(
    remoteDist,
    path.join(publicDir, 'remotes', 'provider', version),
  );
}

// 2. Build Layer 2 Nested Remote (v1 & v2) and copy immediately into public/remotes/nested/{v1,v2}
for (const version of ['v1', 'v2']) {
  const nestedDist = path.join(rootDir, 'packages', 'nested-remote', 'dist');
  fs.rmSync(nestedDist, { recursive: true, force: true });
  run('pnpm', ['--filter', '@demo/nested-remote', 'build'], {
    env: {
      DEMO_VERSION: version,
      DEMO_ASSET_PREFIX: `${cfOrigin}/remotes/nested/${version}/`,
    },
  });
  copyFiltered(
    nestedDist,
    path.join(publicDir, 'remotes', 'nested', version),
  );
}

// 3. Build Shell Deployment Console UI (same-origin with Cloudflare Worker)
run('pnpm', ['--filter', '@demo/shell', 'build'], {
  env: {
    DEMO_API_ORIGIN: '',
    DEMO_CONSUMER_ORIGIN: vercelOrigin,
  },
});

// 4. Copy Shell SPA into packages/control-plane/public/
const shellDist = path.join(rootDir, 'packages', 'shell', 'dist');
const shellIndexHtml = findShellIndexHtml(shellDist);
fs.copyFileSync(shellIndexHtml, path.join(publicDir, 'index.html'));
if (fs.existsSync(path.join(shellDist, 'static'))) {
  copyFiltered(path.join(shellDist, 'static'), path.join(publicDir, 'static'));
}

// 4b. Compute a deterministic BUILD_ID from all built remote manifests so the
// Cloudflare Worker automatically refreshes cached KV snapshots on every deploy.
const hash = crypto.createHash('sha256');
for (const rel of [
  'remotes/provider/v1/static/mf-manifest.json',
  'remotes/provider/v2/static/mf-manifest.json',
  'remotes/nested/v1/static/mf-manifest.json',
  'remotes/nested/v2/static/mf-manifest.json',
]) {
  hash.update(fs.readFileSync(path.join(publicDir, rel)));
}
const buildId = hash.digest('hex').slice(0, 12);
fs.writeFileSync(
  path.join(rootDir, 'packages', 'control-plane', 'src', 'build-id.ts'),
  `// Auto-generated by scripts/build-deploy.mjs\nexport const BUILD_ID = '${buildId}';\n`,
  'utf8',
);
console.log(`✓ Generated control-plane BUILD_ID: ${buildId}`);

// 5. Build Consumer Host (Modern.js SSR -> Vercel Build Output API v3)
run('pnpm', ['--filter', '@demo/consumer', 'run', 'deploy'], {
  env: {
    MODERNJS_DEPLOY: 'vercel',
    DEMO_API_ORIGIN: cfOrigin,
    DEMO_CONSUMER_ORIGIN: vercelOrigin,
  },
});

// Workaround for Modern.js canary `modern deploy` emitting absolute build-machine
// paths for server plugins in `.vercel/output/functions/index.func/index.js`.
const vercelEntryPath = path.join(
  rootDir,
  'packages',
  'consumer',
  '.vercel',
  'output',
  'functions',
  'index.func',
  'index.js',
);
if (fs.existsSync(vercelEntryPath)) {
  const original = fs.readFileSync(vercelEntryPath, 'utf8');
  const rewritten = original.replace(
    /require\((['"])\/[^'"]*\/node_modules\/([^'"]+)\1\)/g,
    "require('./node_modules/$2')",
  );
  if (rewritten !== original) {
    fs.writeFileSync(vercelEntryPath, rewritten, 'utf8');
    console.log(
      '✓ Rewrote absolute server plugin require() paths in Vercel function entry',
    );
  }
}

// 6. Build Dual Cloudflare Edge Service App Workers (Producer + Host)
const writeEdgeAssetsIgnore = distDir => {
  fs.writeFileSync(
    path.join(distDir, '.assetsignore'),
    'bundles/\nworker/\n**/*.map\n',
    'utf8',
  );
};

// Clear rspack persistent cache before fresh production build so mf-scopes codegen always runs.
fs.rmSync(
  path.join(rootDir, 'packages', 'edge-producer', 'node_modules', '.cache'),
  { recursive: true, force: true },
);
fs.rmSync(
  path.join(rootDir, 'packages', 'edge-producer', 'node_modules', '.modern-js'),
  { recursive: true, force: true },
);

run('pnpm', ['--filter', '@demo/edge-producer', 'build'], {
  env: {
    DEMO_EDGE_PRODUCER_ORIGIN: edgeProducerOrigin,
  },
});
writeEdgeAssetsIgnore(path.join(rootDir, 'packages', 'edge-producer', 'dist'));

run('pnpm', ['--filter', '@demo/edge-host', 'build'], {
  env: {
    DEMO_EDGE_PRODUCER_ORIGIN: edgeProducerOrigin,
    DEMO_CF_ORIGIN: cfOrigin,
    DEMO_VERCEL_ORIGIN: vercelOrigin,
  },
});
writeEdgeAssetsIgnore(path.join(rootDir, 'packages', 'edge-host', 'dist'));

console.log('\n✅ Production artifacts ready:');
console.log(`   - Cloudflare Worker + Assets : ${publicDir}`);
console.log(
  `   - Cloudflare Edge Producer   : ${path.join(rootDir, 'packages', 'edge-producer', 'dist', 'worker', 'mf-service-provider.js')} (${edgeProducerOrigin})`,
);
console.log(
  `   - Cloudflare Edge Host       : ${path.join(rootDir, 'packages', 'edge-host', 'dist', 'worker', 'index.js')} (${edgeHostOrigin})`,
);
console.log(
  `   - Vercel Prebuilt SSR Output : ${path.join(rootDir, 'packages', 'consumer', '.vercel', 'output')}`,
);
