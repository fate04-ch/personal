import type { APIRoute } from 'astro';
import { getEnv } from '../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../lib/auth';
import { saveUploadedImage } from '../../lib/uploads';

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return jsonResponse({ error: '未检测到上传的图片文件' }, 400);
    }

    const result = await saveUploadedImage(env, file);
    return jsonResponse(result, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : '图片上传失败';
    return jsonResponse({ error: message }, 400);
  }
};
