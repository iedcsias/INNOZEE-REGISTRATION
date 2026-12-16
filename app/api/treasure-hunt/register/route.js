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
    if (isRateLimited('th_register', ip, 20, 3600000)) {
      return NextResponse.json(
        { error: 'Too many attempts. Try again later.' },
        { status: 429 }
      );
    }

    const fd = await request.formData();
    const T = (k, max = 120) => String(fd.get(k) || '').trim().slice(0, max);
    const bad = (m, status = 400) => NextResponse.json({ error: m }, { status });

    const teamName = T('team_name', 100);
    const leaderName = T('leader_name', 100);
    const leaderPhone = T('leader_phone', 20).replace(/\D/g, '');
    const leaderEmail = T('leader_email', 120).toLowerCase();
    const place = T('place', 100);
    const college = T('college', 140) || null;
    const participants = parseInt(T('participants', 5), 10);
    const member2 = T('member2', 100);
    const member2Phone = T('member2_phone', 20).replace(/\D/g, '');
    const member3 = T('member3', 100);
    const member3Phone = T('member3_phone', 20).replace(/\D/g, '');
    const member4 = T('member4', 100);
    const member4Phone = T('member4_phone', 20).replace(/\D/g, '');
    const bus = T('bus', 5) === '1' ? 1 : 0;
    const txn = T('txn', 20);
    const agreed = T('agreed', 5) === '1';

    if (!teamName) return bad('Team Name is required');
    if (!leaderName) return bad('Team Leader Name is required');
    if (!/^\d{10}$/.test(leaderPhone)) {
      return bad('Enter a valid 10-digit Team Leader phone number');
    }
    if (!/^\S+@\S+\.\S+$/.test(leaderEmail)) {
      return bad('Enter a valid Team Leader email');
    }
    if (!place) return bad('Place is required');
    if (participants !== 4) {
      return bad('Each Treasure Hunt team must have 4 members');
    }
    if (!member2) return bad('Member 2 Name is required');
    if (!/^\d{10}$/.test(member2Phone)) {
      return bad('Enter a valid 10-digit phone number for Member 2');
    }
    if (!member3) return bad('Member 3 Name is required');
    if (!/^\d{10}$/.test(member3Phone)) {
      return bad('Enter a valid 10-digit phone number for Member 3');
    }
    if (!member4) return bad('Member 4 Name is required');
    if (!/^\d{10}$/.test(member4Phone)) {
      return bad('Enter a valid 10-digit phone number for Member 4');
    }
    if (!/^[A-Za-z0-9]{6,12}$/.test(txn)) {
      return bad('Enter a valid UPI transaction ID (6 to 12 characters)');
    }
    if (!agreed) {
      return bad('You must agree to the Rules & Regulations');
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

    const [pool, cfg] = await Promise.all([getPool(), getSettings()]);
    if (cfg.treasureHuntOpen === false) {
      return bad('Treasure Hunt registrations are currently closed.', 403);
    }
    const countRes = await pool.query('SELECT COUNT(*)::int AS count FROM treasure_hunt_regs');
    if ((countRes.rows[0]?.count || 0) >= 20) {
      return bad('All 20 Treasure Hunt slots are full', 409);
    }

    let uid = null;
    let paymentPhoto = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      uid = 'TH-' + crypto.randomBytes(3).toString('hex').toUpperCase();
      paymentPhoto = `${uid}-pay.${payExt}`;

      try {
        await pool.query(
          `INSERT INTO treasure_hunt_regs(
            uid,team_name,leader_name,leader_phone,leader_email,place,college,
            participants,member2,member2_phone,member3,member3_phone,member4,member4_phone,bus,txn,payment_photo,agreed
          ) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,1)`,
          [
            uid,
            teamName,
            leaderName,
            leaderPhone,
            leaderEmail,
            place,
            college,
            participants,
            member2,
            member2Phone,
            member3,
            member3Phone,
            member4,
            member4Phone,
            bus,
            txn,
            paymentPhoto,
          ]
        );
        break;
      } catch (e) {
        if (e.code === '23505') {
          if (e.constraint === 'treasure_hunt_regs_pkey' && attempt < 4) {
            continue;
          }
          const msg =
            {
              u_th_email: 'This Team Leader email is already registered',
              u_th_phone: 'This Team Leader phone number is already registered',
              u_th_txn: 'This transaction ID was already used',
            }[e.constraint] || 'Team is already registered';
          return bad(msg, 409);
        }
        throw e;
      }
    }

    if (!(await putPhoto(paymentPhoto, detectedPayMime, payBuffer))) {
      await pool.query('DELETE FROM treasure_hunt_regs WHERE uid=$1', [uid]);
      return bad('Payment screenshot upload failed, please try again', 502);
    }

    return NextResponse.json({
      uid,
      team_name: teamName,
      leader_name: leaderName,
      participants,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
