import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function POST(request, { params }) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const { uid } = await params;
    const cleanUid = String(uid || '').trim().toUpperCase();
    if (!/^(EVT|TH)-[A-F0-9]{6}$/.test(cleanUid)) {
      return NextResponse.json({ error: 'Invalid ticket ID' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const table = cleanUid.startsWith('TH-') ? 'treasure_hunt_regs' : 'regs';
    const pool = await getPool();
    const res = await pool.query(`UPDATE ${table} SET paid=$1 WHERE uid=$2`, [
      body.paid ? 1 : 0,
      cleanUid,
    ]);
    if (!res.rowCount) {
      return NextResponse.json({ error: 'Registration not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: 1 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
