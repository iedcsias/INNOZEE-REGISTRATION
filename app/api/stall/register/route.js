import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';
import { getClientIp, isRateLimited } from '@/lib/rate-limit';

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    if (isRateLimited('stall_register', ip, 20, 3600000)) {
      return NextResponse.json(
        { error: 'Too many attempts. Try again later.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const T = (k, max = 200) => String(body[k] || '').trim().slice(0, max);
    const bad = (m, status = 400) => NextResponse.json({ error: m }, { status });

    const name = T('name', 100);
    const place = T('place', 100);
    const contact = T('contact', 20).replace(/\D/g, '');
    const businessName = T('business_name', 120);
    const businessCategory = T('business_category', 100);
    const businessDuration = T('business_duration', 100);
    const businessAbout = T('business_about', 4000);
    const electricity = body.electricity === '1' || body.electricity === 1 ? 1 : 0;
    const additionalRequirements = T('additional_requirements', 600) || null;

    if (!name) return bad('Name is required');
    if (!place) return bad('Place is required');
    if (!/^\d{10}$/.test(contact)) {
      return bad('Enter a valid 10-digit contact number');
    }
    if (!businessName) return bad('Name of business/brand is required');
    if (!businessCategory) return bad('Type/category of business/brand is required');
    if (!businessDuration) {
      return bad('Please mention how long you have been running this business');
    }
    if (!businessAbout) {
      return bad('Please tell us about your business');
    }
    const wordCount = businessAbout.split(/\s+/).filter(Boolean).length;
    if (wordCount > 500) {
      return bad('Business description must be under 500 words');
    }

    const pool = await getPool();
    let uid = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      uid = 'STL-' + crypto.randomBytes(3).toString('hex').toUpperCase();
      try {
        await pool.query(
          `INSERT INTO stall_regs(
            uid,name,place,contact,business_name,business_category,
            business_duration,business_about,electricity,additional_requirements
          ) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            uid,
            name,
            place,
            contact,
            businessName,
            businessCategory,
            businessDuration,
            businessAbout,
            electricity,
            additionalRequirements,
          ]
        );
        break;
      } catch (e) {
        if (e.code === '23505' && e.constraint === 'stall_regs_pkey' && attempt < 4) {
          continue;
        }
        throw e;
      }
    }

    return NextResponse.json({
      uid,
      name,
      business_name: businessName,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error, please try again' }, { status: 500 });
  }
}
