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

    const pool = await getPool();
    try {
      await pool.query('INSERT INTO volunteers(code,name) VALUES($1,$2)', [code, name]);
      return NextResponse.json({ ok: 1 });
    } catch {
      return NextResponse.json({ error: 'This code already exists' }, { status: 400 });
    }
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
