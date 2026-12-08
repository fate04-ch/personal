import type { APIRoute } from 'astro';
import { getEnv } from '../../../lib/db';
import {
  changePassword,
  isAuthenticated,
  jsonResponse,
  unauthorizedResponse,
  verifyPassword,
} from '../../../lib/auth';

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const body = (await request.json()) as { currentPassword?: string; newPassword?: string };
    const currentPassword = String(body?.currentPassword || '');
    const newPassword = String(body?.newPassword || '');

    if (!(await verifyPassword(env, currentPassword))) {
      return jsonResponse({ error: '当前密码不正确' }, 400);
    }

    await changePassword(env, newPassword);
    return jsonResponse({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : '修改密码失败';
    return jsonResponse({ error: message }, 400);
  }
};
