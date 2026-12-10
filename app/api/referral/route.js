import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const ip = getClientIp(request);
    if (isRateLimited('referral', ip, 60, 60000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const code = String(request.nextUrl.searchParams.get('code') || '')
      .trim()
      .toUpperCase();

    if (!/^[A-Z0-9_-]{2,24}$/.test(code)) {
      return NextResponse.json({ valid: false, discount_pct: 0 });
    }

    const pool = await getPool();
    const res = await pool.query(
      'SELECT code,discount_pct FROM volunteers WHERE code=$1',
      [code]
    );
    const row = res.rows[0];
    if (!row) {
      return NextResponse.json({ valid: false, discount_pct: 0 });
    }

    const pct = Math.min(100, Math.max(0, Number(row.discount_pct || 0)));
    return NextResponse.json({
      valid: true,
      code: row.code,
      discount_pct: pct,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
