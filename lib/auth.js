import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getEnvConfig } from './db';

export const SESSION_COOKIE = 'sid';
export const SESSION_MAX_AGE_SEC = 43200; // 12 hours

export function timingSafeEqualStr(a, b) {
  const hash = (x) => crypto.createHash('sha256').update(String(x)).digest();
  return crypto.timingSafeEqual(hash(a), hash(b));
}

export function signExpiry(expiryMs, secret) {
  return crypto.createHmac('sha256', secret).update(String(expiryMs)).digest('hex');
}

export function createSessionValue() {
  const { sessionSecret } = getEnvConfig();
  const expiry = Date.now() + SESSION_MAX_AGE_SEC * 1000;
  return `${expiry}.${signExpiry(expiry, sessionSecret)}`;
}

export function verifySessionValue(value) {
  if (!value || typeof value !== 'string') return false;
  const [expiryStr, sig] = value.split('.');
  const expiry = Number(expiryStr);
  if (!expiry || expiry <= Date.now() || !sig || sig.length !== 64) {
    return false;
  }
  try {
    const { sessionSecret } = getEnvConfig();
    const expected = signExpiry(expiry, sessionSecret);
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return verifySessionValue(token);
}

function isSameOrigin(request) {
  const method = request.method?.toUpperCase() || 'GET';
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const host = request.headers.get('host');
  const origin = request.headers.get('origin');
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function requireAdmin(request) {
  if (request && !isSameOrigin(request)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  const ok = await isAdminAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: 'Login required' }, { status: 401 });
  }
  return null;
}
