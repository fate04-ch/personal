import type { APIRoute } from 'astro';
import { getEnv } from '../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../lib/auth';
import { renderMarkdown } from '../../lib/markdown';

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const body = (await request.json()) as { markdown?: string };
    return jsonResponse({ html: renderMarkdown(body?.markdown || '') });
  } catch {
    return jsonResponse({ error: '预览渲染失败' }, 400);
  }
};
