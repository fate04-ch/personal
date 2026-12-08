import type { APIRoute } from 'astro';
import { getEnv, getProfile, saveProfile, type SiteProfile } from '../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../lib/auth';

export const GET: APIRoute = async ({ locals }) => {
  const env = getEnv(locals);
  return jsonResponse({ profile: await getProfile(env) });
};

export const PUT: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const body = (await request.json()) as Partial<SiteProfile>;
    const updated = await saveProfile(env, body);
    return jsonResponse({ profile: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : '保存个人资料失败';
    return jsonResponse({ error: message }, 400);
  }
};
