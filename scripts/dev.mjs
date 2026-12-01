import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const services = [
  {
    name: 'remote-v1',
    cmd: 'pnpm',
    args: ['--filter', '@demo/remote', 'dev'],
    env: { DEMO_VERSION: 'v1', PORT: '4301' },
  },
  {
    name: 'remote-v2',
    cmd: 'pnpm',
    args: ['--filter', '@demo/remote', 'dev'],
    env: { DEMO_VERSION: 'v2', PORT: '4304' },
  },
  {
    name: 'nested-v1',
    cmd: 'pnpm',
    args: ['--filter', '@demo/nested-remote', 'dev'],
    env: { DEMO_VERSION: 'v1', PORT: '4302' },
  },
  {
    name: 'nested-v2',
    cmd: 'pnpm',
    args: ['--filter', '@demo/nested-remote', 'dev'],
    env: { DEMO_VERSION: 'v2', PORT: '4305' },
  },
  {
    name: 'control-plane',
    cmd: 'pnpm',
    args: [
      '--filter',
      '@demo/control-plane',
      'exec',
      'wrangler',
      'dev',
      '--port',
      '4306',
      '--var',
      'CONSUMER_ORIGIN:http://localhost:4308',
      '--var',
      'LOCAL_PROVIDER_V1:http://localhost:4301/static/mf-manifest.json',
      '--var',
      'LOCAL_PROVIDER_V2:http://localhost:4304/static/mf-manifest.json',
      '--var',
      'LOCAL_NESTED_V1:http://localhost:4302/static/mf-manifest.json',
      '--var',
      'LOCAL_NESTED_V2:http://localhost:4305/static/mf-manifest.json',
    ],
  },
  {
    name: 'consumer',
    cmd: 'pnpm',
    args: ['--filter', '@demo/consumer', 'dev'],
    env: {
      PORT: '4308',
      DEMO_API_ORIGIN: 'http://localhost:4306',
      DEMO_CONSUMER_ORIGIN: 'http://localhost:4308',
    },
  },
  {
    name: 'shell',
    cmd: 'pnpm',
    args: ['--filter', '@demo/shell', 'dev'],
    env: {
      PORT: '4300',
      DEMO_API_ORIGIN: 'http://localhost:4306',
      DEMO_CONSUMER_ORIGIN: 'http://localhost:4308',
    },
  },
];

const children = services.map(svc => {
  const child = spawn(svc.cmd, svc.args, {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, ...svc.env },
  });
  child.on('exit', code => {
    if (code && code !== 0) {
      console.error(`[${svc.name}] exited with code ${code}`);
    }
  });
  return child;
});

function shutdown() {
  for (const child of children) child.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('Starting App Federation Demo locally:');
console.log('  Shell Console : http://localhost:4300');
console.log('  Consumer SSR  : http://localhost:4308');
console.log('  Control Plane : http://localhost:4306');
