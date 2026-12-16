import { NextResponse } from 'next/server';
import { getPool, getSettings } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

function parseFee(val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.floor(n);
}

export async function POST(request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const event = String(body.event || '').trim().slice(0, 120);
    if (!event) {
      return NextResponse.json({ error: 'Event name is required' }, { status: 400 });
    }

    const upi = String(body.upi || '').trim().slice(0, 100);
    const qrMode = body.qrMode === 'upi' ? 'upi' : 'upload';

    const sNoFood = parseFee(body.fees?.student?.nofood);
    const sFood = parseFee(body.fees?.student?.food);
    const gNoFood = parseFee(body.fees?.general?.nofood);
    const gFood = parseFee(body.fees?.general?.food);

    if ([sNoFood, sFood, gNoFood, gFood].some((v) => v === null)) {
      return NextResponse.json({ error: 'Invalid fee amount' }, { status: 400 });
    }

    const current = await getSettings();
    const merged = {
      event,
      upi,
      qrMode,
      entryOpen:
        body.entryOpen !== undefined
          ? Boolean(body.entryOpen)
          : current.entryOpen !== false,
      treasureHuntOpen:
        body.treasureHuntOpen !== undefined
          ? Boolean(body.treasureHuntOpen)
          : current.treasureHuntOpen !== false,
      fees: {
        student: { nofood: sNoFood, food: sFood },
        general: { nofood: gNoFood, food: gFood },
      },
      qrFiles: current.qrFiles || {},
    };

    const pool = await getPool();
    await pool.query(
      "INSERT INTO settings VALUES('cfg',$1) ON CONFLICT(k) DO UPDATE SET v=$1",
      [JSON.stringify(merged)]
    );
    return NextResponse.json({ ok: 1 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
