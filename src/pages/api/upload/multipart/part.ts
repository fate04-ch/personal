import type { APIRoute } from 'astro';
import { getEnv } from '../../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../../lib/auth';
import { uploadMultipartImagePart } from '../../../../lib/uploads';

export const PUT: APIRoute = async ({ request, url, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const key = url.searchParams.get('key') || '';
    const uploadId = url.searchParams.get('uploadId') || '';
    const partNumber = Number(url.searchParams.get('partNumber'));
    const body = await request.arrayBuffer();

    const result = await uploadMultipartImagePart(env, key, uploadId, partNumber, body);
    return jsonResponse(result, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : '分片上传失败';
    return jsonResponse({ error: message }, 400);
  }
};
