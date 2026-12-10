import type { APIRoute } from 'astro';
import { getEnv } from '../../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../../lib/auth';
import { completeMultipartImageUpload } from '../../../../lib/uploads';

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const body = (await request.json()) as {
      key?: string;
      uploadId?: string;
      parts?: Array<{ partNumber: number; etag: string }>;
    };

    const result = await completeMultipartImageUpload(
      env,
      body.key || '',
      body.uploadId || '',
      body.parts || []
    );
    return jsonResponse(result, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : '合并图片分片失败';
    return jsonResponse({ error: message }, 400);
  }
};
