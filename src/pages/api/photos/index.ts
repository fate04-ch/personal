import type { APIRoute } from 'astro';
import { createPhoto, getEnv, listPhotos } from '../../../lib/db';
import { isAuthenticated, jsonResponse, unauthorizedResponse } from '../../../lib/auth';

export const GET: APIRoute = async ({ locals }) => {
  const env = getEnv(locals);
  return jsonResponse({ photos: await listPhotos(env) });
};

export const POST: APIRoute = async ({ request, cookies, locals }) => {
  const env = getEnv(locals);
  if (!(await isAuthenticated(env, cookies))) return unauthorizedResponse();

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

    const images = Array.isArray(body?.images)
      ? body.images.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean)
      : body?.src?.trim()
        ? [body.src.trim()]
        : [];

    if (!body?.title?.trim() || images.length === 0) {
      return jsonResponse({ error: '请填写照片标题并至少上传一张图片' }, 400);
    }

    const photo = await createPhoto(env, {
      title: body.title,
      place: body.place,
      date: body.date,
      note: body.note,
      src: images[0],
      images,
      sortOrder: body.sortOrder,
    });

    return jsonResponse({ photo }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : '添加照片失败';
    return jsonResponse({ error: message }, 400);
  }
};
