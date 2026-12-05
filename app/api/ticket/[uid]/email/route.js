import { NextResponse } from 'next/server';
import { getPool, getSettings } from '@/lib/db';
import { sendTicketEmail } from '@/lib/email';
import { detectImageMime } from '@/lib/storage';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

export async function POST(request, { params }) {
  try {
    const ip = getClientIp(request);
    if (isRateLimited('ticket_email', ip, 20, 3600000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const { uid } = await params;
    const cleanUid = String(uid || '').trim().toUpperCase();
    if (!/^(EVT|TH)-[A-F0-9]{6}$/.test(cleanUid)) {
      return NextResponse.json({ error: 'Invalid ticket ID' }, { status: 400 });
    }

    const fd = await request.formData();
    const file = fd.get('ticket');
    if (!file || typeof file !== 'object' || file.size <= 0 || file.size > 2_500_000) {
      return NextResponse.json({ error: 'Invalid ticket image' }, { status: 400 });
    }

    const ticketBuffer = Buffer.from(await file.arrayBuffer());
    if (detectImageMime(ticketBuffer) !== 'image/jpeg') {
      return NextResponse.json({ error: 'Ticket must be a JPEG image' }, { status: 400 });
    }

    const pool = await getPool();
    const isTreasureHunt = cleanUid.startsWith('TH-');
    const res = isTreasureHunt
      ? await pool.query(
          'SELECT leader_email AS email,team_name AS name FROM treasure_hunt_regs WHERE uid=$1',
          [cleanUid]
        )
      : await pool.query(
          'SELECT email,name,category,food,amount FROM regs WHERE uid=$1',
          [cleanUid]
        );
    const r = res.rows[0];
    if (!r) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    const cfg = await getSettings();
    const result = await sendTicketEmail({
      to: r.email,
      name: r.name,
      uid: cleanUid,
      eventName: cfg.event,
      category: isTreasureHunt ? 'treasure-hunt' : r.category,
      food: isTreasureHunt ? 0 : r.food,
      amount: isTreasureHunt ? 800 : r.amount,
      ticketBuffer,
    });

    return NextResponse.json({ ok: 1, sent: result.sent });
  } catch (err) {
    console.error('Ticket email route error:', err);
    return NextResponse.json({ error: 'Failed to send ticket email' }, { status: 500 });
  }
}
