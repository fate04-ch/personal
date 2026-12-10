import type { CloudflareEnv } from '../env';

const ALLOWED_TYPES: Record<string, { ext: string; mime: string }> = {
  'image/jpeg': { ext: '.jpg', mime: 'image/jpeg' },
  'image/jpg': { ext: '.jpg', mime: 'image/jpeg' },
  'image/png': { ext: '.png', mime: 'image/png' },
  'image/webp': { ext: '.webp', mime: 'image/webp' },
  'image/gif': { ext: '.gif', mime: 'image/gif' },
  'image/avif': { ext: '.avif', mime: 'image/avif' },
  'image/bmp': { ext: '.bmp', mime: 'image/bmp' },
  'image/heic': { ext: '.heic', mime: 'image/heic' },
  'image/heif': { ext: '.heif', mime: 'image/heif' },
  'image/tiff': { ext: '.tif', mime: 'image/tiff' },
};

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
};

function randomHex(byteLen: number): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export function isSafeUploadKey(key: string): boolean {
  if (!key || key.includes('..') || key.includes('/') || key.includes('\\')) {
    return false;
  }
  const ext = getExt(key);
  return Boolean(MIME_BY_EXT[ext]);
}

export function resolveImageFormat(
  filename: string,
  contentType?: string
): { ext: string; mime: string } {
  const normalizedType = (contentType || '').trim().toLowerCase();
  if (normalizedType && ALLOWED_TYPES[normalizedType]) {
    return ALLOWED_TYPES[normalizedType];
  }

  const ext = getExt(filename || '');
  const mime = MIME_BY_EXT[ext];
  if (mime) {
    return { ext: ext === '.jpeg' ? '.jpg' : ext === '.tiff' ? '.tif' : ext, mime };
  }

  throw new Error('仅支持 JPG / PNG / WebP / GIF / AVIF / HEIC / BMP / TIFF 格式图片');
}

export function makeUploadKey(ext: string): string {
  return `${Date.now()}-${randomHex(6)}${ext}`;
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

  const matched = resolveImageFormat(file.name || '', file.type || '');
  const filename = makeUploadKey(matched.ext);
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

export async function startMultipartImageUpload(
  env: CloudflareEnv,
  originalFilename: string,
  contentType?: string
): Promise<{ uploadId: string; key: string; url: string }> {
  if (!env.BUCKET) {
    throw new Error('缺少 Cloudflare R2 绑定 (BUCKET)，请检查 wrangler.jsonc 配置');
  }

  const matched = resolveImageFormat(originalFilename, contentType);
  const key = makeUploadKey(matched.ext);
  const upload = await env.BUCKET.createMultipartUpload(key, {
    httpMetadata: {
      contentType: matched.mime,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  return {
    uploadId: upload.uploadId,
    key,
    url: `/uploads/${key}`,
  };
}

export async function uploadMultipartImagePart(
  env: CloudflareEnv,
  key: string,
  uploadId: string,
  partNumber: number,
  body: ArrayBuffer
): Promise<{ partNumber: number; etag: string }> {
  if (!env.BUCKET) {
    throw new Error('缺少 Cloudflare R2 绑定 (BUCKET)');
  }
  if (!isSafeUploadKey(key) || !uploadId) {
    throw new Error('无效的分片上传参数');
  }
  if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) {
    throw new Error('无效的分片编号');
  }
  if (!body || body.byteLength === 0) {
    throw new Error('分片数据为空');
  }

  const multipart = env.BUCKET.resumeMultipartUpload(key, uploadId);
  const uploaded = await multipart.uploadPart(partNumber, body);
  return {
    partNumber: uploaded.partNumber,
    etag: uploaded.etag,
  };
}

export async function completeMultipartImageUpload(
  env: CloudflareEnv,
  key: string,
  uploadId: string,
  parts: Array<{ partNumber: number; etag: string }>
): Promise<{ key: string; url: string }> {
  if (!env.BUCKET) {
    throw new Error('缺少 Cloudflare R2 绑定 (BUCKET)');
  }
  if (!isSafeUploadKey(key) || !uploadId || !Array.isArray(parts) || parts.length === 0) {
    throw new Error('无效的分片合并参数');
  }

  const sortedParts = [...parts]
    .map((p) => ({ partNumber: Number(p.partNumber), etag: String(p.etag || '') }))
    .filter((p) => Number.isInteger(p.partNumber) && p.partNumber >= 1 && p.etag)
    .sort((a, b) => a.partNumber - b.partNumber);

  if (sortedParts.length === 0) {
    throw new Error('没有可合并的分片');
  }

  const multipart = env.BUCKET.resumeMultipartUpload(key, uploadId);
  await multipart.complete(sortedParts);
  return {
    key,
    url: `/uploads/${key}`,
  };
}

export async function abortMultipartImageUpload(
  env: CloudflareEnv,
  key: string,
  uploadId: string
): Promise<void> {
  if (!env.BUCKET || !isSafeUploadKey(key) || !uploadId) return;
  try {
    const multipart = env.BUCKET.resumeMultipartUpload(key, uploadId);
    await multipart.abort();
  } catch {
    // ignore already completed or expired multipart uploads
  }
}

export async function readUploadedImage(
  env: CloudflareEnv,
  filename: string
): Promise<{ body: ReadableStream; contentType: string; etag?: string; size?: number } | null> {
  if (!env.BUCKET || !isSafeUploadKey(filename)) {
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
    size: typeof object.size === 'number' ? object.size : undefined,
  };
}
