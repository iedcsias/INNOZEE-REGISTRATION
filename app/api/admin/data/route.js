import { NextResponse } from 'next/server';
import { getPool, getSettings } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const pool = await getPool();
    const [cfg, regs, vols, thRegs, stallRegs] = await Promise.all([
      getSettings(),
      pool.query('SELECT * FROM regs ORDER BY created DESC'),
      pool.query('SELECT * FROM volunteers ORDER BY points DESC'),
      pool.query('SELECT * FROM treasure_hunt_regs ORDER BY created DESC'),
      pool.query('SELECT * FROM stall_regs ORDER BY created DESC'),
    ]);
    return NextResponse.json({
      cfg,
      regs: regs.rows,
      vols: vols.rows,
      thRegs: thRegs.rows,
      stallRegs: stallRegs.rows,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
