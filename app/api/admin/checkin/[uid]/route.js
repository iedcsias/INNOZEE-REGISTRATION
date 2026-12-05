import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function POST(request, { params }) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const { uid } = await params;
    const u = decodeURIComponent(uid).trim().toUpperCase();
    if (!/^(EVT|TH)-[A-F0-9]{6}$/.test(u)) {
      return NextResponse.json({ status: 'invalid', msg: 'Invalid ticket format' });
    }

    const pool = await getPool();

    if (u.startsWith('TH-')) {
      const r = await pool.query(
        'UPDATE treasure_hunt_regs SET checked_in=1,checked_at=now() WHERE uid=$1 AND paid=1 AND checked_in=0 RETURNING team_name,leader_name,participants',
        [u]
      );
      if (r.rowCount) {
        const row = r.rows[0];
        return NextResponse.json({
          status: 'ok',
          msg: 'Treasure Hunt Entry Allowed',
          name: `${row.team_name} (Leader: ${row.leader_name})`,
          category: `Treasure Hunt · ${row.participants} Members`,
          food: 0,
        });
      }

      const x = (
        await pool.query(
          'SELECT team_name,leader_name,paid,checked_at FROM treasure_hunt_regs WHERE uid=$1',
          [u]
        )
      ).rows[0];
      if (!x) {
        return NextResponse.json({ status: 'invalid', msg: 'Treasure Hunt ticket not found' });
      }
      if (!x.paid) {
        return NextResponse.json({
          status: 'unpaid',
          msg: 'Treasure Hunt payment not verified yet',
          name: `${x.team_name} (${x.leader_name})`,
        });
      }
      return NextResponse.json({
        status: 'used',
        msg:
          'Already scanned at ' +
          new Date(x.checked_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        name: `${x.team_name} (${x.leader_name})`,
      });
    }

    const r = await pool.query(
      'UPDATE regs SET checked_in=1,checked_at=now() WHERE uid=$1 AND paid=1 AND checked_in=0 RETURNING name,category,food',
      [u]
    );
    if (r.rowCount) {
      return NextResponse.json({ status: 'ok', msg: 'Entry allowed', ...r.rows[0] });
    }

    const x = (await pool.query('SELECT name,paid,checked_at FROM regs WHERE uid=$1', [u])).rows[0];
    if (!x) {
      return NextResponse.json({ status: 'invalid', msg: 'Ticket not found' });
    }
    if (!x.paid) {
      return NextResponse.json({ status: 'unpaid', msg: 'Payment not verified yet', name: x.name });
    }
    return NextResponse.json({
      status: 'used',
      msg:
        'Already scanned at ' +
        new Date(x.checked_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      name: x.name,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
