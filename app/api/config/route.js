import { NextResponse } from 'next/server';
import { getSettings } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const c = await getSettings();
    return NextResponse.json({
      event: c.event,
      fees: c.fees,
      entryOpen: c.entryOpen !== false,
      treasureHuntOpen: c.treasureHuntOpen !== false,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
