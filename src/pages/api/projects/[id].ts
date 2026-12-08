import type { APIRoute } from 'astro';
import { deleteProject, getEnv, getProjectById, updateProject } from '../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../lib/auth';

export const GET: APIRoute = async ({ params, locals }) => {
  const env = getEnv(locals);
  const id = Number(params.id);
  if (!Number.isInteger(id)) return jsonResponse({ error: '无效的作品 ID' }, 400);
  const project = await getProjectById(env, id);
  if (!project) return jsonResponse({ error: '作品不存在' }, 404);
  return jsonResponse({ project });
};

export const PUT: APIRoute = async ({ params, request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  const id = Number(params.id);
  if (!Number.isInteger(id)) return jsonResponse({ error: '无效的作品 ID' }, 400);

  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (typeof body.title === 'string' && !body.title.trim()) {
      return jsonResponse({ error: '作品名称不能为空' }, 400);
    }

    const updated = await updateProject(env, id, {
      title: typeof body.title === 'string' ? body.title : undefined,
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      year: typeof body.year === 'string' ? body.year : undefined,
      category: typeof body.category === 'string' ? body.category : undefined,
      summary: typeof body.summary === 'string' ? body.summary : undefined,
      stack: typeof body.stack === 'string' ? body.stack : undefined,
      cover: typeof body.cover === 'string' ? body.cover : undefined,
      demoUrl: typeof body.demoUrl === 'string' ? body.demoUrl : undefined,
      githubUrl: typeof body.githubUrl === 'string' ? body.githubUrl : undefined,
      body: typeof body.body === 'string' ? body.body : undefined,
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
    });

    if (!updated) return jsonResponse({ error: '作品不存在' }, 404);
    return jsonResponse({ project: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : '更新作品失败';
    return jsonResponse({ error: message }, 400);
  }
};

export const DELETE: APIRoute = async ({ params, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  const id = Number(params.id);
  if (!Number.isInteger(id)) return jsonResponse({ error: '无效的作品 ID' }, 400);

  const deleted = await deleteProject(env, id);
  if (!deleted) return jsonResponse({ error: '作品不存在' }, 404);
  return jsonResponse({ ok: true });
};
