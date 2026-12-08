import type { AstroCookies } from 'astro';
import type { CloudflareEnv } from '../env';
import {
  createSessionRecord,
  deleteSessionRecord,
  getSetting,
  isSessionValid,
  setSetting,
} from './db';

export const SESSION_COOKIE = 'hp_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
const PASSWORD_KEY = 'admin_password_hash';
const PBKDF2_ITERATIONS = 100_000;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function hashPassword(password: string, saltHex?: string): Promise<string> {
  const saltBytes = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const actualSaltHex = saltHex || toHex(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `pbkdf2:${actualSaltHex}:${toHex(new Uint8Array(bits))}`;
}

function getInitialPassword(env: CloudflareEnv): string {
  return env.ADMIN_PASSWORD?.trim() || 'admin123456';
}

async function ensurePasswordHash(env: CloudflareEnv): Promise<string> {
  const existing = await getSetting(env, PASSWORD_KEY);
  if (existing && existing.startsWith('pbkdf2:')) {
    return existing;
  }
  const hashed = await hashPassword(getInitialPassword(env));
  await setSetting(env, PASSWORD_KEY, hashed);
  return hashed;
}

export async function verifyPassword(env: CloudflareEnv, password: string): Promise<boolean> {
  const stored = await ensurePasswordHash(env);
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const [, saltHex, storedHex] = parts;
  const candidate = await hashPassword(password, saltHex);
  const candidateHex = candidate.split(':')[2];
  return timingSafeEqualBytes(fromHex(storedHex), fromHex(candidateHex));
}

export async function changePassword(env: CloudflareEnv, newPassword: string): Promise<void> {
  const trimmed = newPassword.trim();
  if (trimmed.length < 6) {
    throw new Error('新密码长度至少为 6 位');
  }
  await setSetting(env, PASSWORD_KEY, await hashPassword(trimmed));
}

export async function isAuthenticated(env: CloudflareEnv, cookies: AstroCookies): Promise<boolean> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (!token) return false;
  return isSessionValid(env, token);
}

export async function loginAndSetCookie(
  env: CloudflareEnv,
  cookies: AstroCookies,
  isHttps: boolean
): Promise<void> {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = Date.now() + SESSION_TTL_MS;
  await createSessionRecord(env, token, expiresAt);

  cookies.set(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function logoutAndClearCookie(
  env: CloudflareEnv,
  cookies: AstroCookies
): Promise<void> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    await deleteSessionRecord(env, token);
  }
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

export function unauthorizedResponse(): Response {
  return new Response(JSON.stringify({ error: '请先登录管理后台' }), {
    status: 401,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
