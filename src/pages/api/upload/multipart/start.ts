import type { APIRoute } from 'astro';
import { getEnv } from '../../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../../lib/auth';
import { startMultipartImageUpload } from '../../../../lib/uploads';

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const body = (await request.json()) as { filename?: string; contentType?: string };
    if (!body?.filename) {
      return jsonResponse({ error: '缺少文件名参数' }, 400);
    }

    const result = await startMultipartImageUpload(env, body.filename, body.contentType);
    return jsonResponse(result, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : '初始化分片上传失败';
    return jsonResponse({ error: message }, 400);
  }
};
