import type { APIRoute } from 'astro';
import { deleteNote, getEnv, getNoteById, updateNote } from '../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../lib/auth';

export const GET: APIRoute = async ({ params, locals }) => {
  const env = getEnv(locals);
  const id = Number(params.id);
  if (!Number.isInteger(id)) return jsonResponse({ error: '无效的随笔 ID' }, 400);
  const note = await getNoteById(env, id);
  if (!note) return jsonResponse({ error: '随笔不存在' }, 404);
  return jsonResponse({ note });
};

export const PUT: APIRoute = async ({ params, request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  const id = Number(params.id);
  if (!Number.isInteger(id)) return jsonResponse({ error: '无效的随笔 ID' }, 400);

  try {
    const body = (await request.json()) as {
      title?: string;
      slug?: string;
      date?: string;
      topic?: string;
      summary?: string;
      body?: string;
    };
    if (body.title !== undefined && !body.title.trim()) {
      return jsonResponse({ error: '随笔标题不能为空' }, 400);
    }

    const updated = await updateNote(env, id, body);
    if (!updated) return jsonResponse({ error: '随笔不存在' }, 404);
    return jsonResponse({ note: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : '更新随笔失败';
    return jsonResponse({ error: message }, 400);
  }
};

export const DELETE: APIRoute = async ({ params, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  const id = Number(params.id);
  if (!Number.isInteger(id)) return jsonResponse({ error: '无效的随笔 ID' }, 400);

  const deleted = await deleteNote(env, id);
  if (!deleted) return jsonResponse({ error: '随笔不存在' }, 404);
  return jsonResponse({ ok: true });
};
