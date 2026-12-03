import { NextResponse } from 'next/server';
import { getPool, getSettings } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { deletePhoto, detectImageMime, putPhoto } from '@/lib/storage';

const VALID_TIERS = new Set([
  'student-nofood',
  'student-food',
  'general-nofood',
  'general-food',
]);

const EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_FILE_SIZE = 3_000_000;

export async function POST(request, { params }) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const { tier } = await params;
    if (!VALID_TIERS.has(tier)) {
      return NextResponse.json({ error: 'Invalid QR tier' }, { status: 400 });
    }

    const fd = await request.formData();
    const file = fd.get('file');
    if (!file || typeof file !== 'object' || file.size <= 0) {
      return NextResponse.json({ error: 'Select a QR image file' }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'QR image must be under 3 MB' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detectedMime = detectImageMime(buffer);
    if (!detectedMime || !EXT[detectedMime]) {
      return NextResponse.json(
        { error: 'Upload a valid PNG, JPG, or WebP image' },
        { status: 400 }
      );
    }

    const filename = `qr-${tier}.${EXT[detectedMime]}`;
    const ok = await putPhoto(filename, detectedMime, buffer);
    if (!ok) {
      return NextResponse.json({ error: 'Failed to save QR image' }, { status: 502 });
    }

    const cfg = await getSettings();
    const prevName = cfg.qrFiles?.[tier];
    if (prevName && prevName !== filename) {
      await deletePhoto(prevName).catch(() => {});
    }

    const updated = {
      ...cfg,
      qrMode: 'upload',
      qrFiles: {
        ...(cfg.qrFiles || {}),
        [tier]: filename,
      },
    };

    const pool = await getPool();
    await pool.query(
      "INSERT INTO settings VALUES('cfg',$1) ON CONFLICT(k) DO UPDATE SET v=$1",
      [JSON.stringify(updated)]
    );

    return NextResponse.json({ ok: 1, file: filename });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  try {
    const { tier } = await params;
    if (!VALID_TIERS.has(tier)) {
      return NextResponse.json({ error: 'Invalid QR tier' }, { status: 400 });
    }

    const cfg = await getSettings();
    const prevName = cfg.qrFiles?.[tier];
    if (prevName) {
      await deletePhoto(prevName).catch(() => {});
    }

    const qrFiles = { ...(cfg.qrFiles || {}) };
    delete qrFiles[tier];

    const updated = { ...cfg, qrFiles };
    const pool = await getPool();
    await pool.query(
      "INSERT INTO settings VALUES('cfg',$1) ON CONFLICT(k) DO UPDATE SET v=$1",
      [JSON.stringify(updated)]
    );

    return NextResponse.json({ ok: 1 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
