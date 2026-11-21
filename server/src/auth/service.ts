import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { cloneRow } from '../db/connection.ts';

const MAX_FAILED_ATTEMPTS = 10;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

interface FailRecord {
  count: number;
  windowStartMs: number;
}

const failedAttempts = new Map<string, FailRecord>();

export function resetLoginRateLimits(): void {
  failedAttempts.clear();
}

export function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export type LoginResult =
  | { status: 'ok'; token: string; username: string; expiresAt: string }
  | { status: 'invalid' }
  | { status: 'rate_limited'; retryAfterSec: number };

export function loginAdmin(
  db: DatabaseSync,
  username: string,
  password: string,
  clientKey: string,
  ttlHours: number,
): LoginResult {
  const now = Date.now();
  const existingRate = failedAttempts.get(clientKey);
  if (existingRate) {
    if (now - existingRate.windowStartMs >= RATE_LIMIT_WINDOW_MS) {
      failedAttempts.delete(clientKey);
    } else if (existingRate.count >= MAX_FAILED_ATTEMPTS) {
      const retryAfterSec = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - existingRate.windowStartMs)) / 1000);
      return { status: 'rate_limited', retryAfterSec };
    }
  }

  const row = db.prepare('SELECT id, username, password_salt, password_hash FROM admin_users WHERE username = ?').get(username);
  if (!row) {
    recordFailure(clientKey, now);
    return { status: 'invalid' };
  }

  const user = cloneRow<{
    id: number;
    username: string;
    password_salt: string;
    password_hash: string;
  }>(row);

  if (!verifyPassword(password, user.password_salt, user.password_hash)) {
    recordFailure(clientKey, now);
    return { status: 'invalid' };
  }

  failedAttempts.delete(clientKey);
  db.exec("DELETE FROM admin_sessions WHERE expires_at <= datetime('now');");

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAtDate = new Date(now + ttlHours * 60 * 60 * 1000);
  const expiresAtIso = expiresAtDate.toISOString();

  db.prepare('INSERT INTO admin_sessions (token_hash, admin_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    user.id,
    expiresAtIso,
  );

  return {
    status: 'ok',
    token: rawToken,
    username: user.username,
    expiresAt: expiresAtIso,
  };
}

function recordFailure(clientKey: string, now: number): void {
  const cur = failedAttempts.get(clientKey);
  if (!cur || now - cur.windowStartMs >= RATE_LIMIT_WINDOW_MS) {
    failedAttempts.set(clientKey, { count: 1, windowStartMs: now });
  } else {
    cur.count += 1;
  }
}

export function verifySessionToken(db: DatabaseSync, rawToken: string | undefined): { username: string } | null {
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.username AS username, s.expires_at AS expires_at
       FROM admin_sessions s
       JOIN admin_users u ON u.id = s.admin_id
       WHERE s.token_hash = ?`,
    )
    .get(tokenHash);
  if (!row) return null;

  const session = cloneRow<{ username: string; expires_at: string }>(row);
  if (Date.parse(session.expires_at) <= Date.now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return { username: session.username };
}

export function logoutSession(db: DatabaseSync, rawToken: string | undefined): void {
  if (!rawToken) return;
  const tokenHash = hashSessionToken(rawToken);
  db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
}
