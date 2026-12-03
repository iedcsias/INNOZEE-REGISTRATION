import { NextResponse } from 'next/server';
import { getSettings } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const c = await getSettings();
    const upi = typeof c.upi === 'string' ? c.upi.trim() : '';
    if (!upi || !upi.includes('@') || upi.toLowerCase() === 'yourname@upi') {
      return NextResponse.json(
        { error: 'UPI payment details are not configured' },
        { status: 503 }
      );
    }

    const amount = parseInt(request.nextUrl.searchParams.get('amount') || '0', 10) || 0;
    const params = new URLSearchParams({
      pa: upi,
      pn: c.event,
      am: String(amount),
      cu: 'INR',
    });
    const upiUri = `upi://pay?${params.toString()}`;
    return NextResponse.json({ upi, upiUri });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
