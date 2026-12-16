import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getPool, getSettings } from '@/lib/db';
import { detectImageMime, putPhoto } from '@/lib/storage';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

const EXT = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_FILE_SIZE = 3_000_000;

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    if (isRateLimited('register', ip, 20, 3600000)) {
      return NextResponse.json(
        { error: 'Too many attempts. Try again later.' },
        { status: 429 }
      );
    }

    const fd = await request.formData();
    const T = (k, max = 140) => String(fd.get(k) || '').trim().slice(0, max);
    const bad = (m, status = 400) => NextResponse.json({ error: m }, { status });

    const cat = T('category', 20);
    if (!['student', 'general'].includes(cat)) {
      return bad('Choose student or general');
    }

    const requiredFields =
      cat === 'student'
        ? ['name', 'email', 'phone', 'place', 'college', 'department', 'txn']
        : ['name', 'email', 'phone', 'place', 'occupation', 'txn'];

    for (const f of requiredFields) {
      if (!T(f)) {
        return bad(`${f === 'txn' ? 'Transaction ID' : f} is required`);
      }
    }

    const file = fd.get('photo');
    const hasFile = file && typeof file === 'object' && file.size > 0;
    if (cat === 'student' && !hasFile) {
      return bad('Upload your student ID as a JPG, PNG or WebP image');
    }

    let photoExt = null;
    let photoBuffer = null;
    let photoMime = null;
    if (hasFile) {
      if (file.size > MAX_FILE_SIZE) {
        return bad('Photo must be under 3 MB');
      }
      photoBuffer = Buffer.from(await file.arrayBuffer());
      const detectedMime = detectImageMime(photoBuffer);
      if (!detectedMime || !EXT[detectedMime]) {
        return bad('Upload your student ID as a valid JPG, PNG or WebP image');
      }
      photoExt = EXT[detectedMime];
      photoMime = detectedMime;
    }

    const payFile = fd.get('payment_photo');
    const hasPayFile = payFile && typeof payFile === 'object' && payFile.size > 0;
    if (!hasPayFile) {
      return bad('Upload your payment screenshot as a JPG, PNG or WebP image');
    }
    if (payFile.size > MAX_FILE_SIZE) {
      return bad('Payment screenshot must be under 3 MB');
    }
    const payBuffer = Buffer.from(await payFile.arrayBuffer());
    const detectedPayMime = detectImageMime(payBuffer);
    if (!detectedPayMime || !EXT[detectedPayMime]) {
      return bad('Upload your payment screenshot as a valid JPG, PNG or WebP image');
    }
    const payExt = EXT[detectedPayMime];

    const phone = T('phone', 20).replace(/\D/g, '');
    const email = T('email', 120).toLowerCase();
    const txn = T('txn', 20);

    if (!/^\d{10}$/.test(phone)) {
      return bad('Enter a valid 10-digit phone number');
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return bad('Enter a valid email');
    }
    if (!/^[A-Za-z0-9]{6,12}$/.test(txn)) {
      return bad('Enter a valid UPI transaction ID (6 to 12 characters)');
    }

    let finalOccupation = T('occupation', 60);
    if (cat === 'general' && finalOccupation === 'Other') {
      const other = T('occupation_other', 80);
      if (!other) {
        return bad('Please describe what describes you best');
      }
      finalOccupation = `Other: ${other}`;
    }

    const pool = await getPool();
    const cfg = await getSettings();
    if (cfg.entryOpen === false) {
      return bad('Entry Pass registrations are currently closed.', 403);
    }
    const food = T('food', 5) === '1' ? 1 : 0;
    const bus = T('bus', 5) === '1' ? 1 : 0;
    const baseAmount = cfg.fees[cat][food ? 'food' : 'nofood'];
    const ref = T('referral', 24).toUpperCase() || null;

    let discountPct = 0;
    if (ref) {
      const volRes = await pool.query(
        'SELECT discount_pct FROM volunteers WHERE code=$1',
        [ref]
      );
      if (!volRes.rowCount) {
        return bad('This referral code is not valid');
      }
      discountPct = Math.min(
        100,
        Math.max(0, Number(volRes.rows[0]?.discount_pct || 0))
      );
    }

    const amount =
      discountPct > 0
        ? Math.max(0, Math.round((baseAmount * (100 - discountPct)) / 100))
        : baseAmount;

    let uid = null;
    let photo = null;
    let paymentPhoto = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      uid = 'EVT-' + crypto.randomBytes(3).toString('hex').toUpperCase();
      photo = photoExt ? `${uid}.${photoExt}` : null;
      paymentPhoto = `${uid}-pay.${payExt}`;

      try {
        await pool.query(
          'INSERT INTO regs(uid,category,name,email,phone,place,college,department,occupation,food,bus,referral,txn,amount,photo,payment_photo) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)',
          [
            uid,
            cat,
            T('name', 100),
            email,
            phone,
            T('place', 100),
            T('college', 140),
            cat === 'student' ? T('department', 100) : null,
            finalOccupation,
            food,
            bus,
            ref,
            txn,
            amount,
            photo,
            paymentPhoto,
          ]
        );
        break;
      } catch (e) {
        if (e.code === '42703') {
          await pool.query('ALTER TABLE regs ADD COLUMN IF NOT EXISTS department TEXT');
          continue;
        }
        if (e.code === '23505') {
          if (e.constraint === 'regs_pkey' && attempt < 4) {
            continue;
          }
          const msg =
            {
              u_email: 'This email is already registered',
              u_phone: 'This phone number is already registered',
              u_txn: 'This transaction ID was already used',
            }[e.constraint] || 'You are already registered';
          return bad(msg, 409);
        }
        throw e;
      }
    }

    if (photo && !(await putPhoto(photo, photoMime, photoBuffer))) {
      await pool.query('DELETE FROM regs WHERE uid=$1', [uid]);
      return bad('Photo upload failed, please try again', 502);
    }

    if (!(await putPhoto(paymentPhoto, detectedPayMime, payBuffer))) {
      await pool.query('DELETE FROM regs WHERE uid=$1', [uid]);
      return bad('Payment screenshot upload failed, please try again', 502);
    }

    if (ref) {
      await pool.query('UPDATE volunteers SET points=points+1 WHERE code=$1', [ref]);
    }

    return NextResponse.json({ uid });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
