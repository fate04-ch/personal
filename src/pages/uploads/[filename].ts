import type { APIRoute } from 'astro';
import { getEnv } from '../../lib/db';
import { readUploadedImage } from '../../lib/uploads';

export const GET: APIRoute = async ({ params, locals }) => {
  const env = getEnv(locals);
  const filename = params.filename || '';
  const image = await readUploadedImage(env, filename);
  if (!image) {
    return new Response('Not Found', { status: 404 });
  }

  const headers = new Headers({
    'Content-Type': image.contentType,
    'Cache-Control': 'public, max-age=31536000, immutable',
  });
  if (image.etag) {
    headers.set('ETag', image.etag);
  }
  if (typeof image.size === 'number') {
    headers.set('Content-Length', String(image.size));
  }

  return new Response(image.body, {
    status: 200,
    headers,
  });
};
