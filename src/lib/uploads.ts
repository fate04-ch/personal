import type { CloudflareEnv } from '../env';

const ALLOWED_TYPES: Record<string, { ext: string; mime: string }> = {
  'image/jpeg': { ext: '.jpg', mime: 'image/jpeg' },
  'image/jpg': { ext: '.jpg', mime: 'image/jpeg' },
  'image/png': { ext: '.png', mime: 'image/png' },
  'image/webp': { ext: '.webp', mime: 'image/webp' },
  'image/gif': { ext: '.gif', mime: 'image/gif' },
  'image/avif': { ext: '.avif', mime: 'image/avif' },
};

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

function randomHex(byteLen: number): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export async function saveUploadedImage(
  env: CloudflareEnv,
  file: File
): Promise<{ url: string; filename: string }> {
  if (!env.BUCKET) {
    throw new Error('缺少 Cloudflare R2 绑定 (BUCKET)，请检查 wrangler.jsonc 配置');
  }
  if (!file || file.size === 0) {
    throw new Error('请选择要上传的图片文件');
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('图片体积不能超过 10MB');
  }

  let matched = ALLOWED_TYPES[file.type.toLowerCase()];
  if (!matched) {
    const ext = getExt(file.name || '');
    const mime = MIME_BY_EXT[ext];
    if (mime) {
      matched = { ext: ext === '.jpeg' ? '.jpg' : ext, mime };
    }
  }
  if (!matched) {
    throw new Error('仅支持 JPG / PNG / WebP / GIF / AVIF 格式图片');
  }

  const filename = `${Date.now()}-${randomHex(6)}${matched.ext}`;
  const arrayBuffer = await file.arrayBuffer();

  await env.BUCKET.put(filename, arrayBuffer, {
    httpMetadata: {
      contentType: matched.mime,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  return {
    filename,
    url: `/uploads/${filename}`,
  };
}

export async function readUploadedImage(
  env: CloudflareEnv,
  filename: string
): Promise<{ body: ReadableStream; contentType: string; etag?: string } | null> {
  if (!env.BUCKET || !filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return null;
  }

  const ext = getExt(filename);
  const fallbackMime = MIME_BY_EXT[ext];
  if (!fallbackMime) return null;

  const object = await env.BUCKET.get(filename);
  if (!object || !object.body) return null;

  return {
    body: object.body,
    contentType: object.httpMetadata?.contentType || fallbackMime,
    etag: object.httpEtag,
  };
}
