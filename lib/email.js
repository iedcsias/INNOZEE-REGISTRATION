import nodemailer from 'nodemailer';

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);
}

export async function sendTicketEmail({
  to,
  name,
  uid,
  eventName,
  category,
  food,
  amount,
  ticketBuffer,
}) {
  const user = (process.env.GMAIL_USER || '').trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || '').trim();
  if (!user || !pass) {
    return { sent: false, reason: 'GMAIL_USER or GMAIL_APP_PASSWORD not configured' };
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  const safeEvent = escapeHtml(eventName || 'Event Registration');
  const safeName = escapeHtml(name);
  const safeUid = escapeHtml(uid);
  const passType =
    category === 'treasure-hunt'
      ? 'Treasure Hunt (4 Members)'
      : category === 'student'
        ? 'Student'
        : 'General';
  const foodLabel =
    category === 'treasure-hunt'
      ? 'Entry Pass'
      : food
        ? 'With food'
        : 'Without food';

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0b190f;color:#eef4ef;border-radius:16px;">
      <p style="margin:0 0 6px;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#b7e24e;">IEDC SIAS &times; MYBF</p>
      <h1 style="margin:0 0 8px;font-size:24px;color:#ffffff;">${safeEvent}</h1>
      <p style="margin:0 0 20px;color:#b5c9ba;font-size:14px;">Hi ${safeName}, your registration is confirmed. Your entry QR ticket is attached to this email.</p>
      <div style="background:#f8fbf6;color:#142017;padding:18px;border-radius:12px;margin-bottom:18px;">
        <p style="margin:0 0 6px;font-size:12px;color:#68766b;text-transform:uppercase;">Ticket ID</p>
        <p style="margin:0 0 12px;font-size:22px;font-weight:700;font-family:monospace;">${safeUid}</p>
        <p style="margin:0;font-size:14px;"><strong>Pass:</strong> ${passType} (${foodLabel}) &middot; <strong>Fee:</strong> &#8377;${amount}</p>
      </div>
      <p style="margin:0;font-size:13px;color:#b5c9ba;line-height:1.5;">
        <strong style="color:#b7e24e;">Important:</strong> Please keep the attached QR ticket saved on your phone. You must present it at the gate for entry.
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: `"${eventName || 'INNOZEE 2026'}" <${user}>`,
    to,
    subject: `Your Entry Ticket (${uid}) - ${eventName || 'Event'}`,
    html,
    attachments: [
      {
        filename: `${uid}.jpg`,
        content: ticketBuffer,
        contentType: 'image/jpeg',
      },
    ],
  });

  return { sent: true };
}
