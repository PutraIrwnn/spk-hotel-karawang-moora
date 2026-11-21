import fs from 'node:fs';
import path from 'node:path';

export interface AppConfig {
  repoRoot: string;
  port: number;
  dbPath: string;
  distClientDir: string;
  adminUsername: string;
  adminPassword: string;
  sessionTtlHours: number;
  cookieSecure: boolean;
  nodeEnv: string;
  showDemoHint: boolean;
}

function assertSupportedNodeVersion(): void {
  const major = Number(process.versions.node.split('.')[0] ?? '0');
  if (!Number.isInteger(major) || major < 24) {
    throw new Error(
      `SPK Hotel Karawang membutuhkan Node.js >= 24.0.0 untuk modul bawaan node:sqlite. Versi saat ini: ${process.versions.node}`,
    );
  }
}

export function resolveRepoRoot(startDir: string = import.meta.dirname): string {
  let current = path.resolve(startDir);
  while (true) {
    if (fs.existsSync(path.join(current, 'package.json'))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      throw new Error(`Tidak dapat menemukan package.json dari direktori ${startDir}`);
    }
    current = parent;
  }
}

function loadDotEnvIfPresent(repoRoot: string): void {
  const envFile = path.join(repoRoot, '.env');
  if (!fs.existsSync(envFile)) return;
  const content = fs.readFileSync(envFile, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  assertSupportedNodeVersion();
  const repoRoot = overrides.repoRoot ?? resolveRepoRoot();
  loadDotEnvIfPresent(repoRoot);

  const rawPort = Number(process.env.PORT ?? '3001');
  const port = overrides.port ?? (Number.isInteger(rawPort) && rawPort > 0 ? rawPort : 3001);

  const envDbPath = process.env.DB_PATH?.trim();
  const dbPath =
    overrides.dbPath ??
    (envDbPath
      ? envDbPath === ':memory:'
        ? ':memory:'
        : path.resolve(repoRoot, envDbPath)
      : path.join(repoRoot, 'data', 'spk_hotel.db'));

  const distClientDir = overrides.distClientDir ?? path.join(repoRoot, 'dist', 'client');
  const adminUsername = overrides.adminUsername ?? (process.env.ADMIN_USERNAME?.trim() || 'admin');
  const adminPassword = overrides.adminPassword ?? (process.env.ADMIN_PASSWORD || 'karawang-spk-admin');
  const ttlRaw = Number(process.env.SESSION_TTL_HOURS ?? '24');
  const sessionTtlHours = overrides.sessionTtlHours ?? (Number.isFinite(ttlRaw) && ttlRaw > 0 ? ttlRaw : 24);
  const cookieSecure = overrides.cookieSecure ?? process.env.COOKIE_SECURE === 'true';
  const nodeEnv = overrides.nodeEnv ?? (process.env.NODE_ENV || 'development');
  const showDemoHint = overrides.showDemoHint ?? nodeEnv !== 'production';

  return {
    repoRoot,
    port,
    dbPath,
    distClientDir,
    adminUsername,
    adminPassword,
    sessionTtlHours,
    cookieSecure,
    nodeEnv,
    showDemoHint,
  };
}
