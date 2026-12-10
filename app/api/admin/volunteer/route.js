import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function POST(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const body = await request.json().catch(() => ({}));
    const code = String(body.code || '').trim().toUpperCase();
    const name = String(body.name || '').trim();
    const pct = Number(body.discount_pct ?? 0);
    if (!/^[A-Z0-9_-]{2,24}$/.test(code)) {
      return NextResponse.json(
        { error: 'Code must be 2-24 letters, numbers, - or _' },
        { status: 400 }
      );
    }
    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: 'Enter a valid volunteer name (2-80 chars)' },
        { status: 400 }
      );
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return NextResponse.json(
        { error: 'Offer percentage must be between 0 and 100' },
        { status: 400 }
      );
    }
    const discountPct = Math.floor(pct);

    const pool = await getPool();
    try {
      await pool.query(
        'INSERT INTO volunteers(code,name,discount_pct) VALUES($1,$2,$3)',
        [code, name, discountPct]
      );
      return NextResponse.json({ ok: 1 });
    } catch (e) {
      if (e.code === '42703') {
        await pool.query(
          'ALTER TABLE volunteers ADD COLUMN IF NOT EXISTS discount_pct INT DEFAULT 0'
        );
        try {
          await pool.query(
            'INSERT INTO volunteers(code,name,discount_pct) VALUES($1,$2,$3)',
            [code, name, discountPct]
          );
          return NextResponse.json({ ok: 1 });
        } catch (retryErr) {
          if (retryErr.code === '23505') {
            return NextResponse.json({ error: 'This code already exists' }, { status: 400 });
          }
          throw retryErr;
        }
      }
      if (e.code === '23505') {
        return NextResponse.json({ error: 'This code already exists' }, { status: 400 });
      }
      throw e;
    }
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const body = await request.json().catch(() => ({}));
    const code = String(body.code || '').trim().toUpperCase();
    const pct = Number(body.discount_pct ?? 0);
    if (!/^[A-Z0-9_-]{2,24}$/.test(code)) {
      return NextResponse.json({ error: 'Invalid referral code' }, { status: 400 });
    }
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return NextResponse.json(
        { error: 'Offer percentage must be between 0 and 100' },
        { status: 400 }
      );
    }

    const pool = await getPool();
    await pool.query(
      'ALTER TABLE volunteers ADD COLUMN IF NOT EXISTS discount_pct INT DEFAULT 0'
    );
    const res = await pool.query(
      'UPDATE volunteers SET discount_pct=$1 WHERE code=$2',
      [Math.floor(pct), code]
    );
    if (!res.rowCount) {
      return NextResponse.json({ error: 'Volunteer not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: 1 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const body = await request.json().catch(() => ({}));
    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,24}$/.test(code)) {
      return NextResponse.json({ error: 'Invalid referral code' }, { status: 400 });
    }

    const pool = await getPool();
    const res = await pool.query('DELETE FROM volunteers WHERE code=$1', [code]);
    if (!res.rowCount) {
      return NextResponse.json({ error: 'Volunteer not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: 1 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
