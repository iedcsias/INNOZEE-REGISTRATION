import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { getSettings } from '@/lib/db';
import { getPhoto } from '@/lib/storage';

export const dynamic = 'force-dynamic';

const VALID_TIERS = new Set([
  'student-nofood',
  'student-food',
  'general-nofood',
  'general-food',
  'treasure-hunt',
]);

export async function GET(request, { params }) {
  try {
    const { tier } = await params;
    if (!VALID_TIERS.has(tier)) {
      return new NextResponse(null, { status: 400 });
    }

    const cfg = await getSettings();
    const amountParam = request.nextUrl.searchParams.get('amount');
    const hasCustomAmount =
      amountParam !== null &&
      amountParam !== '' &&
      Number.isFinite(Number(amountParam)) &&
      Number(amountParam) >= 0;

    if (tier === 'treasure-hunt' || cfg.qrMode === 'upi' || hasCustomAmount) {
      const upi = String(cfg.upi || '').trim();
      if (!upi || !upi.includes('@') || upi.toLowerCase() === 'yourname@upi') {
        if (tier === 'treasure-hunt' || cfg.qrMode === 'upi') {
          return NextResponse.json(
            { error: 'UPI ID is not configured' },
            { status: 503 }
          );
        }
      } else {
        const [cat, foodKey] = tier.split('-');
        const amount = hasCustomAmount
          ? Math.floor(Number(amountParam))
          : tier === 'treasure-hunt'
            ? 800
            : Number(cfg.fees?.[cat]?.[foodKey] || 0);
      const query = new URLSearchParams({
        pa: upi,
        pn: cfg.event || 'Event',
        am: String(amount),
        cu: 'INR',
      });
      const upiUri = `upi://pay?${query.toString()}`;
      const buf = await QRCode.toBuffer(upiUri, { width: 400, margin: 2 });
        return new NextResponse(buf, {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Cache-Control': 'no-store',
          },
        });
      }
    }

    const customName = cfg.qrFiles?.[tier];
    if (customName) {
      const stored = await getPhoto(customName);
      if (stored) {
        return new NextResponse(stored.buf, {
          status: 200,
          headers: {
            'Content-Type': stored.type,
            'Cache-Control': 'no-store',
          },
        });
      }
    }

    const fallbackPath = path.join(process.cwd(), 'public', 'qr', `${tier}.png`);
    if (fs.existsSync(fallbackPath)) {
      return new NextResponse(fs.readFileSync(fallbackPath), {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'no-store',
        },
      });
    }

    return new NextResponse(null, { status: 404 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
