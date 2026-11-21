import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { closeDatabaseGracefully, openDatabase } from './db/connection.ts';
import { migrateAndSeed } from './db/migrate-and-seed.ts';
import { getDbHealth } from './db/repository.ts';

function main(): void {
  const config = loadConfig();
  const db = openDatabase(config.dbPath);
  migrateAndSeed(db, {
    adminUsername: config.adminUsername,
    adminPassword: config.adminPassword,
  });

  const distReady = fs.existsSync(path.join(config.distClientDir, 'index.html'));
  const health = getDbHealth(db, distReady);
  const app = createApp(db, config);

  const server = serve(
    {
      fetch: app.fetch,
      port: config.port,
      hostname: '127.0.0.1',
    },
    (info) => {
      console.log('');
      console.log('=== SPK Hotel Karawang (Metode MOORA) ===');
      console.log(`Node.js       : v${process.versions.node}`);
      console.log(`Environment   : ${config.nodeEnv}`);
      console.log(`SQLite DB     : ${config.dbPath}`);
      console.log(`DB Status     : WAL=${health.journalMode}, FK=${health.foreignKeys}, Hotels=${health.hotelCount}`);
      console.log(`SPA Bundle    : ${distReady ? 'READY (dist/client)' : 'BELUM DIBUILD (gunakan Vite dev atau npm.cmd run build)'}`);
      console.log(`Server URL    : http://127.0.0.1:${info.port}`);
      console.log('=========================================');
    },
  );

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[FATAL] Port ${config.port} sudah digunakan proses lain (EADDRINUSE). Tutup proses lama atau jalankan dengan variabel PORT berbeda (misal: set PORT=3005&& start-demo.cmd).`,
      );
      closeDatabaseGracefully(db);
      process.exit(1);
    }
    console.error('[server:error]', err);
  });

  const shutdown = (signal: string) => {
    console.log(`\nMenerima ${signal}, menyimpan WAL checkpoint dan menutup database...`);
    server.close(() => {
      closeDatabaseGracefully(db);
      process.exit(0);
    });
    setTimeout(() => {
      closeDatabaseGracefully(db);
      process.exit(0);
    }, 2000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main();
