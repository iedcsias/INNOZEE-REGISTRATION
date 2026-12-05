import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getPhoto } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    const { name } = await params;
    if (!/^(EVT|TH)-[A-F0-9]+(-pay)?\.(jpg|png|webp)$/.test(name)) {
      return new NextResponse(null, { status: 400 });
    }
    const f = await getPhoto(name);
    if (!f) {
      return new NextResponse(null, { status: 404 });
    }
    return new NextResponse(f.buf, {
      status: 200,
      headers: { 'Content-Type': f.type },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
