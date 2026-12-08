import type { APIRoute } from 'astro';
import { getEnv } from '../../../lib/db';
import { jsonResponse, logoutAndClearCookie } from '../../../lib/auth';

export const POST: APIRoute = async ({ cookies, locals }) => {
  const env = getEnv(locals);
  await logoutAndClearCookie(env, cookies);
  return jsonResponse({ ok: true });
};
