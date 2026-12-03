import fs from 'fs';
import path from 'path';
import { getEnvConfig } from './db';

const SAFE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{1,80}$/;

function assertSafeName(name) {
  const base = path.basename(String(name || ''));
  if (!SAFE_NAME_RE.test(base) || base !== name) {
    throw new Error('Invalid file name');
  }
  return base;
}

export function detectImageMime(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export async function putPhoto(name, mimeType, buffer) {
  const safeName = assertSafeName(name);
  const env = getEnvConfig();
  if (env.local) {
    fs.mkdirSync('uploads', { recursive: true });
    fs.writeFileSync(path.join('uploads', safeName), buffer);
    return true;
  }

  const r = await fetch(
    `${env.supabaseUrl}/storage/v1/object/${env.supabaseBucket}/${encodeURIComponent(safeName)}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.supabaseKey}`,
        apikey: env.supabaseKey,
        'Content-Type': mimeType,
        'x-upsert': 'true',
      },
      body: buffer,
    }
  );

  if (!r.ok) {
    console.error('upload', r.status, await r.text());
  }
  return r.ok;
}

export async function getPhoto(name) {
  const safeName = assertSafeName(name);
  const env = getEnvConfig();
  if (env.local) {
    const filePath = path.join('uploads', safeName);
    if (!fs.existsSync(filePath)) return null;
    const ext = safeName.endsWith('.jpg') ? 'jpeg' : safeName.split('.').pop();
    return {
      type: `image/${ext}`,
      buf: fs.readFileSync(filePath),
    };
  }

  const r = await fetch(
    `${env.supabaseUrl}/storage/v1/object/${env.supabaseBucket}/${encodeURIComponent(safeName)}`,
    {
      headers: {
        Authorization: `Bearer ${env.supabaseKey}`,
        apikey: env.supabaseKey,
      },
    }
  );

  if (!r.ok) return null;
  return {
    type: r.headers.get('content-type') || 'image/jpeg',
    buf: Buffer.from(await r.arrayBuffer()),
  };
}

export async function deletePhoto(name) {
  const safeName = assertSafeName(name);
  const env = getEnvConfig();
  if (env.local) {
    const filePath = path.join('uploads', safeName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    return true;
  }

  const r = await fetch(
    `${env.supabaseUrl}/storage/v1/object/${env.supabaseBucket}/${encodeURIComponent(safeName)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${env.supabaseKey}`,
        apikey: env.supabaseKey,
      },
    }
  );
  return r.ok;
}
