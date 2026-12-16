import { NextResponse } from 'next/server';
import { getPool, getSettings } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [pool, cfg] = await Promise.all([getPool(), getSettings()]);
    const res = await pool.query('SELECT COUNT(*)::int AS count FROM treasure_hunt_regs');
    const count = res.rows[0]?.count || 0;
    const max = 20;
    const closedByAdmin = cfg.treasureHuntOpen === false;
    return NextResponse.json({
      count,
      max,
      full: count >= max,
      closedByAdmin,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
