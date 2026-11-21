import type { DatabaseSync } from 'node:sqlite';
import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { verifySessionToken } from './service.ts';

export const SESSION_COOKIE_NAME = 'spk_session';

export interface AuthEnv {
  Variables: {
    adminUsername: string;
  };
}

export function requireAdminAuth(db: DatabaseSync): MiddlewareHandler<AuthEnv> {
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE_NAME);
    const verified = verifySessionToken(db, token);
    if (!verified) {
      return c.json(
        {
          error: {
            code: 'UNAUTHORIZED',
            message: 'Sesi Admin tidak valid atau sudah kedaluwarsa. Silakan login terlebih dahulu.',
          },
        },
        401,
      );
    }
    c.set('adminUsername', verified.username);
    await next();
  };
}
