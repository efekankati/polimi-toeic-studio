import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const useHttps = process.argv.includes('--https');

const apiPort = process.env.PORT || '3002';
const clientPort = process.env.CLIENT_PORT || '5174';
const tsxCli = path.join(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const viteCli = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

// Pre-generate HTTPS certificates before Vite starts if --https is requested
if (useHttps) {
  spawnSync(
    process.execPath,
    [
      '--no-warnings=ExperimentalWarning',
      tsxCli,
      '-e',
      "import { ensureLocalHttpsCerts } from './src/server/certs.ts'; ensureLocalHttpsCerts();",
    ],
    { cwd: rootDir, stdio: 'inherit' }
  );
}

function getLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

const ips = getLanIps();
const scheme = useHttps ? 'https' : 'http';

console.log('\n=====================================================================');
console.log('    POLIMI TOEIC 4-SKILLS PREP STUDIO — Local Server & iOS PWA');
console.log('=====================================================================');
console.log(`  Desktop Browser:      ${scheme}://localhost:${clientPort}`);
for (const ip of ips) {
  console.log(`  iPhone Safari (LAN):  ${scheme}://${ip}:${clientPort}`);
}
if (useHttps && ips.length > 0) {
  console.log(`  1-Tap iOS Root CA:    http://${ips[0]}:${apiPort}/api/certs/root-ca.crt`);
}
console.log('=====================================================================\n');

const sharedEnv = {
  ...process.env,
  PORT: apiPort,
  CLIENT_PORT: clientPort,
  USE_HTTPS: useHttps ? '1' : '0',
};

const serverProc = spawn(
  process.execPath,
  [
    '--no-warnings=ExperimentalWarning',
    '--watch',
    `--watch-path=${path.join(rootDir, 'src/server')}`,
    `--watch-path=${path.join(rootDir, 'src/lib')}`,
    `--watch-path=${path.join(rootDir, 'src/shared')}`,
    tsxCli,
    path.join(rootDir, 'src/server/index.ts'),
  ],
  { cwd: rootDir, stdio: ['ignore', 'inherit', 'inherit'], env: sharedEnv }
);

const clientProc = spawn(
  process.execPath,
  [viteCli, '--host', '0.0.0.0', '--port', clientPort],
  { cwd: rootDir, stdio: ['ignore', 'inherit', 'inherit'], env: sharedEnv }
);

clientProc.on('exit', (code) => {
  if (code) console.error(`[vite] exited with code ${code}`);
});
serverProc.on('exit', (code) => {
  if (code) console.error(`[api] exited with code ${code}`);
});

function shutdown() {
  serverProc.kill();
  clientProc.kill();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
