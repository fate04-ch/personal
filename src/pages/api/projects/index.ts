import type { APIRoute } from 'astro';
import { createProject, getEnv, listProjects } from '../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../lib/auth';

export const GET: APIRoute = async ({ locals }) => {
  const env = getEnv(locals);
  return jsonResponse({ projects: await listProjects(env) });
};

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

  try {
    const body = (await request.json()) as {
      title?: string;
      slug?: string;
      year?: string;
      category?: string;
      summary?: string;
      stack?: string;
      cover?: string;
      demoUrl?: string;
      githubUrl?: string;
      body?: string;
      sortOrder?: number;
    };

    if (!body?.title?.trim()) {
      return jsonResponse({ error: '请输入作品名称' }, 400);
    }

    const project = await createProject(env, {
      title: body.title,
      slug: body.slug,
      year: body.year,
      category: body.category,
      summary: body.summary,
      stack: body.stack,
      cover: body.cover,
      demoUrl: body.demoUrl,
      githubUrl: body.githubUrl,
      body: body.body,
      sortOrder: body.sortOrder,
    });

    return jsonResponse({ project }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : '创建作品失败';
    return jsonResponse({ error: message }, 400);
  }
};
