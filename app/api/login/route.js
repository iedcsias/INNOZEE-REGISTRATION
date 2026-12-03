import { NextResponse } from 'next/server';
import { getEnvConfig } from '@/lib/db';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SEC,
  createSessionValue,
  timingSafeEqualStr,
} from '@/lib/auth';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    if (isRateLimited('login', ip, 10, 900000)) {
      return NextResponse.json(
        { error: 'Too many attempts. Try again later.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { adminPassword } = getEnvConfig();

    if (!timingSafeEqualStr(String(body.password || ''), adminPassword)) {
      return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
    }

    const response = NextResponse.json({ ok: 1 });
    const isHttps = request.nextUrl.protocol === 'https:';
    response.cookies.set(SESSION_COOKIE, createSessionValue(), {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'strict',
      path: '/',
      maxAge: SESSION_MAX_AGE_SEC,
    });
    return response;
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
