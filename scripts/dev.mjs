import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tsxCli = path.join(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

const sharedEnv = {
  ...process.env,
  NODE_OPTIONS: [process.env.NODE_OPTIONS, '--disable-warning=ExperimentalWarning']
    .filter(Boolean)
    .join(' '),
};

console.log('[dev] Memulai Backend API (127.0.0.1:3001) dan Frontend Vite (http://127.0.0.1:5173)...');

const serverProc = spawn(process.execPath, [tsxCli, 'watch', 'server/src/index.ts'], {
  cwd: rootDir,
  stdio: 'inherit',
  env: sharedEnv,
});

const clientProc = spawn(process.execPath, [viteBin], {
  cwd: rootDir,
  stdio: 'inherit',
  env: sharedEnv,
});

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  if (!serverProc.killed) serverProc.kill();
  if (!clientProc.killed) clientProc.kill();

  setTimeout(() => {
    process.exit(exitCode);
  }, 150).unref();
}

serverProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev] Proses server berhenti (kode ${code ?? 0}). Menghentikan Vite...`);
    shutdown(code ?? 1);
  }
});

clientProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev] Proses Vite berhenti (kode ${code ?? 0}). Menghentikan server...`);
    shutdown(code ?? 1);
  }
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
