import type { APIRoute } from 'astro';
import { deletePhoto, getEnv, updatePhoto } from '../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../lib/auth';

export const PUT: APIRoute = async ({ params, request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  const id = Number(params.id);
  if (!Number.isInteger(id)) return jsonResponse({ error: '无效的照片 ID' }, 400);

  try {
    const body = (await request.json()) as {
      title?: string;
      place?: string;
      date?: string;
      note?: string;
      src?: string;
      images?: string[];
      sortOrder?: number;
    };

    const updated = await updatePhoto(env, id, body);
    if (!updated) return jsonResponse({ error: '照片不存在' }, 404);
    return jsonResponse({ photo: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : '更新照片失败';
    return jsonResponse({ error: message }, 400);
  }
};

export const DELETE: APIRoute = async ({ params, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  const id = Number(params.id);
  if (!Number.isInteger(id)) return jsonResponse({ error: '无效的照片 ID' }, 400);

  const deleted = await deletePhoto(env, id);
  if (!deleted) return jsonResponse({ error: '照片不存在' }, 404);
  return jsonResponse({ ok: true });
};
