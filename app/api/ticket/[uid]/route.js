import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getPool } from '@/lib/db';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const ip = getClientIp(request);
    if (isRateLimited('ticket', ip, 60, 60000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const { uid } = await params;
    const cleanUid = String(uid || '').trim().toUpperCase();
    if (!/^EVT-[A-F0-9]{6}$/.test(cleanUid)) {
      return new NextResponse(null, { status: 404 });
    }

    const pool = await getPool();
    const res = await pool.query(
      'SELECT uid,category,name,food,amount,paid FROM regs WHERE uid=$1',
      [cleanUid]
    );
    const r = res.rows[0];
    if (!r) {
      return new NextResponse(null, { status: 404 });
    }
    r.qr = await QRCode.toDataURL(r.uid, { width: 400, margin: 2 });
    return NextResponse.json(r);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
