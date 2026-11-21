import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(rootDir, 'dist', 'server');

fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: {
    index: path.join(rootDir, 'server', 'src', 'index.ts'),
    'reset-seed': path.join(rootDir, 'server', 'src', 'cli', 'reset-seed.ts'),
  },
  outdir: outDir,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: ['node:*'],
  sourcemap: false,
  logLevel: 'info',
});

const builtEntry = path.join(outDir, 'index.js');
const builtReset = path.join(outDir, 'reset-seed.js');
if (!fs.existsSync(builtEntry) || !fs.existsSync(builtReset)) {
  throw new Error('Build server gagal menghasilkan dist/server/index.js atau dist/server/reset-seed.js.');
}

console.log('[build:server] Selesai memaketkan dist/server/index.js dan dist/server/reset-seed.js');
