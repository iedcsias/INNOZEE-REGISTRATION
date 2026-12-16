'use client';

import { useEffect, useState } from 'react';

const HIGHLIGHTS = [
  'Startup Stalls',
  'Founders Storytelling',
  'Guest Session',
  'Workshops',
  'Shark Tank Pitches',
  'Treasure Hunt',
];

function shrinkImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = img.width * k;
      canvas.height = img.height * k;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', 0.7);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

const labelStyle = {
  display: 'block',
  marginBottom: 6,
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: 'var(--ink-muted)',
};

export default function RegisterPage() {
  const [mounted, setMounted] = useState(false);
  const [cfg, setCfg] = useState(null);
  const [cat, setCat] = useState('student');
  const [occupation, setOccupation] = useState('Business owner');
  const [food, setFood] = useState('0');
  const [bus, setBus] = useState('0');
  const [referral, setReferral] = useState('');
  const [referralInfo, setReferralInfo] = useState({
    valid: false,
    discount_pct: 0,
    checked: false,
  });
  const [err, setErr] = useState('');
  const [payment, setPayment] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket] = useState(null);
  const [ticketShareMessage, setTicketShareMessage] = useState('');

  useEffect(() => {
    setMounted(true);
    fetch('/api/config')
      .then((r) => r.json())
      .then((c) => setCfg(c))
      .catch(() => setErr('Could not load event configuration'));
  }, []);

  const foodKey = food === '1' ? 'food' : 'nofood';
  const baseAmount = cfg ? cfg.fees[cat][foodKey] : null;
  const discountPct = referralInfo.valid ? referralInfo.discount_pct : 0;
  const amount =
    baseAmount !== null
      ? discountPct > 0
        ? Math.max(0, Math.round((baseAmount * (100 - discountPct)) / 100))
        : baseAmount
      : null;
  const originalAmount = baseAmount !== null ? baseAmount + 100 : null;

  useEffect(() => {
    const code = referral.trim().toUpperCase();
    if (!code) {
      setReferralInfo({ valid: false, discount_pct: 0, checked: false });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/referral?code=${encodeURIComponent(code)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setReferralInfo({
          valid: Boolean(data.valid),
          discount_pct: Number(data.discount_pct || 0),
          checked: true,
        });
      } catch (e) {
        if (e.name !== 'AbortError') {
          setReferralInfo({ valid: false, discount_pct: 0, checked: false });
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [referral]);

  useEffect(() => {
    if (amount === null || amount === undefined) return;

    const controller = new AbortController();
    setPayment(null);
    setPaymentError('');

    async function loadPaymentDetails() {
      try {
        const response = await fetch(
          `/api/upi-qr?amount=${encodeURIComponent(amount)}`,
          { signal: controller.signal }
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Could not load payment details');
        }
        if (!data.upiUri) {
          throw new Error('Payment details are incomplete');
        }
        setPayment(data);
      } catch (error) {
        if (error.name === 'AbortError') return;
        setPaymentError('Could not load payment details. Please refresh and try again.');
      }
    }

    loadPaymentDetails();
    return () => controller.abort();
  }, [amount]);

  function handleTicketPointerMove(event) {
    if (event.pointerType === 'touch') return;

    const card = event.currentTarget;
    const rect = card.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty('--ticket-rotate-x', `${-y * 6}deg`);
    card.style.setProperty('--ticket-rotate-y', `${x * 8}deg`);
    card.style.setProperty('--ticket-glare-x', `${(x + 0.5) * 100}%`);
    card.style.setProperty('--ticket-glare-y', `${(y + 0.5) * 100}%`);
    card.classList.add('is-tilting');
  }

  function handleTicketPointerLeave(event) {
    const card = event.currentTarget;
    card.style.setProperty('--ticket-rotate-x', '0deg');
    card.style.setProperty('--ticket-rotate-y', '0deg');
    card.classList.remove('is-tilting');
  }

  async function shareTicket() {
    const eventName = cfg?.event || 'INNOZEE 2026';
    const details = `${eventName} entry pass\n${ticket.name}\nTicket ID: ${ticket.uid}`;
    setTicketShareMessage('');

    try {
      if (navigator.share) {
        await navigator.share({ title: eventName, text: details });
        setTicketShareMessage('Ticket shared.');
        return;
      }

      if (!navigator.clipboard) {
        throw new Error('Clipboard sharing is unavailable');
      }
      await navigator.clipboard.writeText(details);
      setTicketShareMessage('Ticket details copied.');
    } catch (error) {
      if (error.name === 'AbortError') return;
      setTicketShareMessage('Could not share the ticket. You can still download it as JPEG.');
    }
  }

  function renderTicketJpegBlob(t) {
    return new Promise((resolve, reject) => {
      if (!t) return reject(new Error('No ticket'));
      const img = new Image();
      img.onload = () => {
        const W = 900;
        const H = 1140;
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d');

        // Outer background
        ctx.fillStyle = '#0b190f';
        ctx.fillRect(0, 0, W, H);

        // Ticket card rounded rect
        const pad = 36;
        const cw = W - pad * 2;
        const ch = H - pad * 2;
        const r = 36;
        const grad = ctx.createLinearGradient(pad, pad, W - pad, H - pad);
        grad.addColorStop(0, '#f8fbf6');
        grad.addColorStop(1, '#e5ede3');

        ctx.beginPath();
        ctx.roundRect(pad, pad, cw, ch, r);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.stroke();

        const x0 = pad + 48;
        const maxW = cw - 96;

        // Brand header
        ctx.fillStyle = '#354739';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.fillText('IEDC SIAS × MYBF', x0, pad + 64);

        // Event title
        ctx.fillStyle = '#142017';
        ctx.font = 'bold 52px system-ui, sans-serif';
        ctx.fillText(cfg?.event || 'INNOZEE 2026', x0, pad + 144, maxW);

        // Subtitle
        ctx.fillStyle = '#68766b';
        ctx.font = '600 26px system-ui, sans-serif';
        ctx.fillText('Hustle Horizon · Entry pass', x0, pad + 188, maxW);

        // Details grid
        const drawField = (label, value, x, y, w) => {
          ctx.fillStyle = '#758076';
          ctx.font = '600 18px system-ui, sans-serif';
          ctx.fillText(label.toUpperCase(), x, y);
          ctx.fillStyle = '#18251b';
          ctx.font = 'bold 26px system-ui, sans-serif';
          ctx.fillText(value, x, y + 34, w);
        };

        const col2 = x0 + maxW / 2 + 12;
        const colW = maxW / 2 - 16;
        drawField('Attendee', t.name, x0, pad + 265, colW);
        drawField(
          'Pass type',
          t.category === 'student' ? 'Student' : 'General',
          col2,
          pad + 265,
          colW
        );
        drawField(
          'Food option',
          t.food ? 'With food' : 'Without food',
          x0,
          pad + 365,
          colW
        );
        drawField('Registration fee', `₹${t.amount}`, col2, pad + 365, colW);
        drawField(
          'Venue',
          'SAFI Institute of Advanced Study (Autonomous)',
          x0,
          pad + 465,
          maxW
        );
        ctx.fillStyle = '#18251b';
        ctx.font = 'bold 24px system-ui, sans-serif';
        ctx.fillText('Vazhayur, Malappuram', x0, pad + 532, maxW);

        // Perforation dashed line
        const perfY = pad + 592;
        ctx.save();
        ctx.setLineDash([12, 10]);
        ctx.strokeStyle = 'rgba(23, 36, 26, 0.32)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pad + 16, perfY);
        ctx.lineTo(W - pad - 16, perfY);
        ctx.stroke();
        ctx.restore();

        // QR box
        const qrSize = 270;
        const qrX = x0;
        const qrY = perfY + 46;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(qrX, qrY, qrSize, qrSize, 22);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#e6e9e4';
        ctx.stroke();
        ctx.drawImage(img, qrX + 16, qrY + 16, qrSize - 32, qrSize - 32);

        // Entry info next to QR
        const infoX = qrX + qrSize + 36;
        const infoW = W - pad - 48 - infoX;
        ctx.fillStyle = '#758076';
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.fillText('ADMIT ONE', infoX, qrY + 54);
        ctx.fillStyle = '#111b14';
        ctx.font = 'bold 38px system-ui, sans-serif';
        ctx.fillText(t.name, infoX, qrY + 104, infoW);

        ctx.fillStyle = '#758076';
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.fillText('TICKET ID', infoX, qrY + 170);
        ctx.fillStyle = '#354739';
        ctx.font = 'bold 28px monospace';
        ctx.fillText(t.uid, infoX, qrY + 210, infoW);

        // Footer
        ctx.strokeStyle = 'rgba(23, 36, 26, 0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x0, H - pad - 82);
        ctx.lineTo(W - pad - 48, H - pad - 82);
        ctx.stroke();

        ctx.fillStyle = '#68766b';
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          'Scan this code at entry · Keep your ticket ID for assistance',
          W / 2,
          H - pad - 42,
          maxW
        );

        c.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('Blob failed'))),
          'image/jpeg',
          0.94
        );
      };
      img.onerror = () => reject(new Error('QR load failed'));
      img.src = t.qr;
    });
  }

  async function downloadTicketJpeg() {
    if (!ticket) return;
    const blob = await renderTicketJpegBlob(ticket);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `${ticket.uid}.jpg`;
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErr('');
    setSubmitting(true);

    try {
      const fd = new FormData(e.currentTarget);
      fd.append('category', cat);
      const photo = fd.get('photo');
      if (photo && typeof photo === 'object' && photo.size > 0) {
        const shrunk = await shrinkImage(photo);
        fd.set('photo', shrunk, 'id.jpg');
      }
      const payPhoto = fd.get('payment_photo');
      if (payPhoto && typeof payPhoto === 'object' && payPhoto.size > 0) {
        const shrunkPay = await shrinkImage(payPhoto);
        fd.set('payment_photo', shrunkPay, 'payment.jpg');
      }

      const r = await fetch('/api/register', { method: 'POST', body: fd });
      const d = await r.json();
      if (!r.ok) {
        setErr(d.error || 'Registration failed');
        setSubmitting(false);
        return;
      }

      const tRes = await fetch('/api/ticket/' + d.uid);
      const t = await tRes.json();
      setTicket(t);

      renderTicketJpegBlob(t)
        .then((blob) => {
          const emailFd = new FormData();
          emailFd.append('ticket', blob, `${d.uid}.jpg`);
          return fetch(`/api/ticket/${d.uid}/email`, {
            method: 'POST',
            body: emailFd,
          });
        })
        .catch(() => { });
    } catch {
      setErr('Network problem, please try again');
      setSubmitting(false);
    }
  }

  return (
    <main style={{ maxWidth: 520, margin: '0 auto' }}>
      {/* Minimal Cinematic Hero */}
      {!ticket && (
        <header className="registration-header">
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 12,
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
              color: 'var(--ink-muted)',
              marginBottom: 8,
            }}
          >
            IEDC SIAS &amp; MYBF Presents
          </div>

          <img
            src="/innozee-logo.png"
            alt="INNOZEE"
            style={{
              width: 'min(320px, 82vw)',
              height: 'auto',
              display: 'block',
              margin: '0 auto',
            }}
          />

          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: '0.24em',
              color: 'var(--lime)',
              textShadow: '0 0 18px rgba(183, 226, 78, 0.35)',
              marginTop: 6,
              textTransform: 'uppercase',
            }}
          >
            Hustle Horizon
          </div>

          <p
            style={{
              margin: '10px 0 0',
              fontSize: 11,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: 'var(--ink-dim)',
            }}
          >
            Built on Questions — Driven by Possibilities
          </p>
        </header>
      )}

      {/* Glassmorphic Registration Card */}
      <section className="innozee-card registration-card">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 18,
          }}
        >
          <span className="innozee-tag">
            {cfg ? cfg.event : 'INNOZEE 2026'} • Registration
          </span>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 11,
              letterSpacing: '0.16em',
              color: 'var(--ink-dim)',
              textTransform: 'uppercase',
            }}
          >
            Pass Entry
          </span>
        </div>

        {!mounted ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
            Loading registration form...
          </div>
        ) : cfg && cfg.entryOpen === false ? (
          <div style={{ textAlign: 'center', padding: '16px 6px' }}>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                color: 'var(--warn)',
                fontSize: 22,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                margin: '0 0 8px',
              }}
            >
              Entry Pass Registrations Closed
            </h2>
            <p style={{ margin: '0 0 22px', color: 'var(--ink-muted)', fontSize: 14 }}>
              General &amp; Student entry pass registrations are currently closed.
            </p>
            <a
              href="/treasure-hunt"
              className="innozee-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
                width: '100%',
              }}
            >
              Go to Treasure Hunt →
            </a>
          </div>
        ) : !ticket ? (
          <>
            {/* Minimal Segmented Category Switch */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                padding: 4,
                borderRadius: 12,
                background: 'rgba(4, 10, 6, 0.55)',
                border: '1px solid var(--line-soft)',
                marginBottom: 18,
              }}
            >
              {['student', 'general'].map((c) => {
                const active = cat === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCat(c)}
                    style={{
                      height: 38,
                      border: 0,
                      borderRadius: 9,
                      background: active
                        ? 'rgba(183, 226, 78, 0.18)'
                        : 'transparent',
                      color: active ? 'var(--lime)' : 'var(--ink-muted)',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      fontSize: 13,
                      cursor: 'pointer',
                      boxShadow: active
                        ? 'inset 0 0 0 1px rgba(183, 226, 78, 0.45)'
                        : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {c}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="registration-form">
              <div
                key={cat}
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                <div>
                  <label style={labelStyle}>Full Name</label>
                  <input
                    name="name"
                    type="text"
                    placeholder="Enter your full name"
                    required
                    className="innozee-input"
                  />
                </div>

                <div>
                  <label style={labelStyle}>Email Address</label>
                  <input
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    required
                    className="innozee-input"
                  />
                </div>

                <div className="form-grid-2">
                  <div>
                    <label style={labelStyle}>Phone Number</label>
                    <input
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      pattern="\d{10}"
                      title="Enter a valid 10-digit phone number"
                      placeholder="10-digit mobile"
                      required
                      onInput={(e) => {
                        e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
                      }}
                      className="innozee-input"
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Place / City</label>
                    <input
                      name="place"
                      type="text"
                      placeholder="e.g. Malappuram"
                      required
                      className="innozee-input"
                    />
                  </div>
                </div>

                {cat === 'student' ? (
                  <>
                    <div>
                      <label style={labelStyle}>College / Institution</label>
                      <input
                        name="college"
                        type="text"
                        placeholder="Your college name"
                        required
                        className="innozee-input"
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Department</label>
                      <input
                        name="department"
                        type="text"
                        placeholder="e.g. Computer Science, Commerce..."
                        required
                        className="innozee-input"
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Student ID (Photo)</label>
                      <input
                        name="photo"
                        type="file"
                        accept="image/*"
                        required
                        className="innozee-input"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label style={labelStyle}>What describes you best?</label>
                      <select
                        name="occupation"
                        value={occupation}
                        onChange={(e) => setOccupation(e.target.value)}
                        className="innozee-input"
                      >
                        {[
                          'Business owner',
                          'Freelancer',
                          'Part time',
                          'Other',
                        ].map((opt) => (
                          <option
                            key={opt}
                            value={opt}
                            style={{ background: '#0c1810', color: '#eef4ef' }}
                          >
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    {occupation === 'Other' && (
                      <div>
                        <label style={labelStyle}>Please describe</label>
                        <input
                          name="occupation_other"
                          type="text"
                          maxLength={80}
                          placeholder="Describe your role or occupation"
                          required
                          className="innozee-input"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="form-grid-2">
                <div>
                  <label style={labelStyle}>Food Preference</label>
                  <select
                    name="food"
                    value={food}
                    onChange={(e) => setFood(e.target.value)}
                    className="innozee-input"
                  >
                    <option
                      value="0"
                      style={{ background: '#0c1810', color: '#eef4ef' }}
                    >
                      Without food
                    </option>
                    <option
                      value="1"
                      style={{ background: '#0c1810', color: '#eef4ef' }}
                    >
                      With food
                    </option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Referral Code</label>
                  <input
                    name="referral"
                    autoComplete="off"
                    placeholder="Optional"
                    value={referral}
                    onChange={(e) => setReferral(e.target.value)}
                    className="innozee-input"
                  />
                  {referral.trim() && referralInfo.checked && (
                    <div
                      style={{
                        marginTop: 5,
                        fontSize: 11,
                        fontWeight: 600,
                        color: referralInfo.valid ? 'var(--lime)' : 'var(--danger)',
                      }}
                    >
                      {referralInfo.valid
                        ? discountPct > 0
                          ? `✓ ${discountPct}% referral offer applied`
                          : '✓ Referral code applied'
                        : 'Invalid referral code'}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label style={labelStyle}>
                  Bus Facility (Boarding from Ramanattukara)
                </label>
                <select
                  name="bus"
                  value={bus}
                  onChange={(e) => setBus(e.target.value)}
                  className="innozee-input"
                >
                  <option
                    value="0"
                    style={{ background: '#0c1810', color: '#eef4ef' }}
                  >
                    Not needed
                  </option>
                  <option
                    value="1"
                    style={{ background: '#0c1810', color: '#eef4ef' }}
                  >
                    Needed (Boarding from Ramanattukara)
                  </option>
                </select>
              </div>

              <div className="payment-panel">
                <div className="payment-total">
                  <div>
                    <div className="payment-label">Total payable · Offer price</div>
                    <div
                      className="payment-amount"
                      style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}
                    >
                      {originalAmount !== null && (
                        <span
                          style={{
                            fontSize: 18,
                            fontWeight: 500,
                            color: 'var(--ink-dim)',
                            textDecoration: 'line-through',
                          }}
                        >
                          ₹{originalAmount}
                        </span>
                      )}
                      <span>{amount !== null ? `₹${amount}` : '-'}</span>
                    </div>
                  </div>
                  {payment?.upi && (
                    <div className="payment-payee">Pay to {payment.upi}</div>
                  )}
                </div>

                <div className="payment-options">
                  <section className="payment-method">
                    <div className="payment-method-label">Option 1</div>
                    <h3 className="payment-method-title">Pay with UPI</h3>
                    <p className="payment-method-copy">
                      Open GPay, PhonePe, or another UPI app with the amount
                      filled in.
                    </p>
                    {payment ? (
                      <a className="upi-pay-link" href={payment.upiUri}>
                        Pay with UPI app
                      </a>
                    ) : paymentError ? (
                      <div className="payment-error" role="alert">
                        Direct payment is unavailable. Scan the QR instead.
                      </div>
                    ) : (
                      <div className="payment-link-status" role="status">
                        Preparing payment link…
                      </div>
                    )}
                  </section>

                  <section className="payment-method">
                    <div className="payment-method-label">Option 2</div>
                    <h3 className="payment-method-title">Scan QR code</h3>
                    <p className="payment-method-copy">
                      Scan with your UPI app and confirm the amount before
                      paying.
                    </p>
                    <div className="payment-qr-frame">
                      <img
                        className="payment-qr"
                        src={
                          discountPct > 0 && amount !== null
                            ? `/api/qr/${cat}-${foodKey}?amount=${amount}`
                            : `/api/qr/${cat}-${foodKey}`
                        }
                        alt={amount !== null ? `UPI payment QR for ₹${amount}` : 'UPI payment QR'}
                      />
                    </div>
                  </section>
                </div>
              </div>

              <div>
                <label style={labelStyle}>UPI Transaction ID</label>
                <input
                  name="txn"
                  required
                  maxLength={12}
                  pattern="[A-Za-z0-9]{6,12}"
                  title="Enter a valid UPI transaction ID (6 to 12 characters)"
                  placeholder="Enter 12-digit UTR / transaction ID"
                  onInput={(e) => {
                    e.target.value = e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
                  }}
                  className="innozee-input"
                />
              </div>

              <div>
                <label style={labelStyle}>Payment Screenshot</label>
                <input
                  name="payment_photo"
                  type="file"
                  accept="image/*"
                  required
                  className="innozee-input"
                />
              </div>

              {err && (
                <div
                  role="alert"
                  style={{
                    color: 'var(--danger)',
                    background: 'var(--danger-bg)',
                    border: '1px solid rgba(252, 165, 165, 0.35)',
                    borderRadius: 10,
                    padding: '10px 12px',
                    fontSize: 13,
                  }}
                >
                  {err}
                </div>
              )}

              <button
                disabled={submitting}
                className="innozee-btn"
                style={{ width: '100%', marginTop: 4 }}
              >
                {submitting ? 'Registering...' : 'Complete Registration'}
              </button>
            </form>
          </>
        ) : (
          <div className="ticket-success">
            <header className="ticket-success-heading">
              <span className="ticket-success-kicker">Registration complete</span>
              <h2>Your entry pass is ready</h2>
              <p>Keep this ticket and present its QR code at the venue.</p>
            </header>

            <article
              className="ticket-card"
              onPointerMove={handleTicketPointerMove}
              onPointerLeave={handleTicketPointerLeave}
              onPointerCancel={handleTicketPointerLeave}
            >
              <div className="ticket-card-content">
                <div className="ticket-card-header">
                  <span className="ticket-brand">IEDC SIAS × MYBF</span>
                </div>

                <h3 className="ticket-event-title">
                  {cfg?.event || 'INNOZEE 2026'}
                </h3>
                <p className="ticket-event-subtitle">Hustle Horizon · Entry pass</p>

                <div className="ticket-details-grid">
                  <div className="ticket-detail">
                    <span>Attendee</span>
                    <strong>{ticket.name}</strong>
                  </div>
                  <div className="ticket-detail">
                    <span>Pass type</span>
                    <strong>
                      {ticket.category === 'student' ? 'Student' : 'General'}
                    </strong>
                  </div>
                  <div className="ticket-detail">
                    <span>Food option</span>
                    <strong>{ticket.food ? 'With food' : 'Without food'}</strong>
                  </div>
                  <div className="ticket-detail">
                    <span>Registration fee</span>
                    <strong>₹{ticket.amount}</strong>
                  </div>
                  <div className="ticket-detail ticket-venue">
                    <span>Venue</span>
                    <strong>
                      SAFI Institute of Advanced Study (Autonomous)
                      <br />
                      Vazhayur, Malappuram
                    </strong>
                  </div>
                </div>

                <div className="ticket-perforation" aria-hidden="true" />

                <div className="ticket-entry-section">
                  <div className="ticket-entry-qr">
                    <img
                      src={ticket.qr}
                      alt={`Entry QR code for ${ticket.name}`}
                    />
                  </div>
                  <div className="ticket-entry-info">
                    <span className="ticket-entry-label">Admit one</span>
                    <strong className="ticket-attendee">{ticket.name}</strong>
                    <span className="ticket-id-label">Ticket ID</span>
                    <code className="ticket-id">{ticket.uid}</code>
                  </div>
                </div>

                <div className="ticket-card-footer">
                  Present this ticket at entry · Keep a JPEG or screenshot saved
                </div>
              </div>
            </article>

            <div className="ticket-actions">
              <button
                type="button"
                className="innozee-btn"
                onClick={downloadTicketJpeg}
              >
                Download ticket (JPEG)
              </button>
              <button
                type="button"
                className="innozee-btn-ghost"
                onClick={shareTicket}
              >
                Share ticket
              </button>
            </div>
            {ticketShareMessage && (
              <p className="ticket-share-message" role="status">
                {ticketShareMessage}
              </p>
            )}
            <p
              style={{
                margin: 0,
                padding: '10px 14px',
                borderRadius: 10,
                background: 'rgba(183, 226, 78, 0.1)',
                border: '1px solid var(--line)',
                color: 'var(--ink)',
                fontSize: 13,
                lineHeight: 1.5,
              }}
            >
              <strong style={{ color: 'var(--lime)' }}>Important:</strong>{' '}
              Please download this ticket as a JPEG or take a screenshot. You
              must present it at the gate for entry.
            </p>
            {!ticket.paid && (
              <p className="ticket-payment-note">
                Payment verification is handled by the event team.
              </p>
            )}
          </div>
        )}
      </section>

      <footer
        style={{
          textAlign: 'center',
          marginTop: 20,
          fontSize: 11,
          color: 'var(--ink-dim)',
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}
      >
        SAFI Institute of Advanced Study (Autonomous) • Vazhayur, Malappuram
      </footer>
    </main>
  );
}
