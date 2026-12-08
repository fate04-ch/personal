import type { APIRoute } from 'astro';
import { getEnv } from '../../../lib/db';
import { jsonResponse, loginAndSetCookie, verifyPassword } from '../../../lib/auth';

export const POST: APIRoute = async ({ request, cookies, url, locals }) => {
  try {
    const env = getEnv(locals);
    const body = (await request.json()) as { password?: string };
    const password = String(body?.password || '');

    if (!password) {
      return jsonResponse({ error: '请输入管理密码' }, 400);
    }
    if (!(await verifyPassword(env, password))) {
      return jsonResponse({ error: '密码不正确，请重试' }, 401);
    }

    await loginAndSetCookie(env, cookies, url.protocol === 'https:');
    return jsonResponse({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : '登录请求格式无效';
    return jsonResponse({ error: message }, 400);
  }
};
