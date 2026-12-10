import type { APIRoute } from 'astro';
import { getEnv } from '../../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../../lib/auth';
import { abortMultipartImageUpload } from '../../../../lib/uploads';

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const body = (await request.json()) as { key?: string; uploadId?: string };
    await abortMultipartImageUpload(env, body.key || '', body.uploadId || '');
    return jsonResponse({ ok: true }, 200);
  } catch {
    return jsonResponse({ ok: true }, 200);
  }
};
