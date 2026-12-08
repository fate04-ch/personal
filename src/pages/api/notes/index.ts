import type { APIRoute } from 'astro';
import { createNote, getEnv, listNotes } from '../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../lib/auth';

export const GET: APIRoute = async ({ locals }) => {
  const env = getEnv(locals);
  return jsonResponse({ notes: await listNotes(env) });
};

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const body = (await request.json()) as {
      title?: string;
      slug?: string;
      date?: string;
      topic?: string;
      summary?: string;
      body?: string;
    };

    if (!body?.title?.trim()) {
      return jsonResponse({ error: '请输入随笔标题' }, 400);
    }

    const note = await createNote(env, {
      title: body.title,
      slug: body.slug,
      date: body.date,
      topic: body.topic,
      summary: body.summary,
      body: body.body || '',
    });

    return jsonResponse({ note }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : '保存随笔失败';
    return jsonResponse({ error: message }, 400);
  }
};
