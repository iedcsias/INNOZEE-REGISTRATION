'use client';

import { useEffect, useState } from 'react';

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

const groupHeadingStyle = {
  fontFamily: 'var(--font-display)',
  fontSize: 13,
  fontWeight: 700,
  letterSpacing: '0.14em',
  textTransform: 'uppercase',
  color: 'var(--lime)',
  margin: '6px 0 0',
  paddingBottom: 6,
  borderBottom: '1px solid var(--line-soft)',
};

export default function TreasureHuntPage() {
  const [mounted, setMounted] = useState(false);
  const [slots, setSlots] = useState({ count: 0, max: 20, full: false });
  const [bus, setBus] = useState('0');
  const [agreed, setAgreed] = useState(false);
  const [payment, setPayment] = useState(null);
  const [paymentError, setPaymentError] = useState('');
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [ticketShareMessage, setTicketShareMessage] = useState('');

  useEffect(() => {
    setMounted(true);
    fetch('/api/treasure-hunt/status')
      .then((r) => r.json())
      .then((s) => {
        if (typeof s.count === 'number') setSlots(s);
      })
      .catch(() => { });
    fetch('/api/upi-qr?amount=400')
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok || !d.upiUri) throw new Error(d.error || 'Unavailable');
        setPayment(d);
      })
      .catch(() => setPaymentError('Direct payment is unavailable. Scan the QR instead.'));
  }, []);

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
    if (!result) return;
    const details = `INNOZEE 2026 Treasure Hunt + Entry Pass\nTeam: ${result.team_name}\nLeader: ${result.leader_name}\nTeam ID: ${result.uid}`;
    setTicketShareMessage('');
    try {
      if (navigator.share) {
        await navigator.share({ title: 'INNOZEE 2026 Treasure Hunt', text: details });
        setTicketShareMessage('Ticket shared.');
        return;
      }
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(details);
      setTicketShareMessage('Ticket details copied.');
    } catch (error) {
      if (error.name === 'AbortError') return;
      setTicketShareMessage('Could not share the ticket. You can still download it as JPEG.');
    }
  }

  function renderTicketJpegBlob(t) {
    return new Promise((resolve, reject) => {
      if (!t || !t.qr) return reject(new Error('No ticket'));
      const img = new Image();
      img.onload = () => {
        const W = 900;
        const H = 1240;
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d');

        ctx.fillStyle = '#0b190f';
        ctx.fillRect(0, 0, W, H);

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

        ctx.fillStyle = '#354739';
        ctx.font = 'bold 20px system-ui, sans-serif';
        ctx.fillText('IEDC SIAS × MYBF', x0, pad + 64);

        ctx.fillStyle = '#142017';
        ctx.font = 'bold 52px system-ui, sans-serif';
        ctx.fillText('INNOZEE 2026', x0, pad + 144, maxW);

        ctx.fillStyle = '#68766b';
        ctx.font = '600 26px system-ui, sans-serif';
        ctx.fillText('Hustle Horizon · Treasure Hunt + Entry pass', x0, pad + 188, maxW);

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
        drawField('Team Name', t.team_name, x0, pad + 265, colW);
        drawField('Team Leader', t.leader_name, col2, pad + 265, colW);
        drawField('Pass type', `Treasure Hunt · ${t.participants} Members`, x0, pad + 365, colW);
        drawField('Registration fee', '₹400', col2, pad + 365, colW);

        // Team Members (4) neatly in 2x2 grid
        ctx.fillStyle = '#758076';
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.fillText('TEAM MEMBERS', x0, pad + 460);
        ctx.fillStyle = '#18251b';
        ctx.font = 'bold 23px system-ui, sans-serif';
        ctx.fillText(`1. ${t.leader_name}`, x0, pad + 494, colW);
        ctx.fillText(`2. ${t.member2 || ''}`, col2, pad + 494, colW);
        ctx.fillText(`3. ${t.member3 || ''}`, x0, pad + 530, colW);
        ctx.fillText(`4. ${t.member4 || ''}`, col2, pad + 530, colW);

        drawField('Venue', 'SAFI Institute of Advanced Study (Autonomous)', x0, pad + 595, maxW);
        ctx.fillStyle = '#18251b';
        ctx.font = 'bold 24px system-ui, sans-serif';
        ctx.fillText('Vazhayur, Malappuram', x0, pad + 662, maxW);

        const perfY = pad + 706;
        ctx.save();
        ctx.setLineDash([12, 10]);
        ctx.strokeStyle = 'rgba(23, 36, 26, 0.32)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pad + 16, perfY);
        ctx.lineTo(W - pad - 16, perfY);
        ctx.stroke();
        ctx.restore();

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

        const infoX = qrX + qrSize + 36;
        const infoW = W - pad - 48 - infoX;
        ctx.fillStyle = '#758076';
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.fillText('ADMIT FOUR', infoX, qrY + 54);
        ctx.fillStyle = '#111b14';
        ctx.font = 'bold 38px system-ui, sans-serif';
        ctx.fillText(t.team_name, infoX, qrY + 104, infoW);

        ctx.fillStyle = '#758076';
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.fillText('TEAM ID', infoX, qrY + 170);
        ctx.fillStyle = '#354739';
        ctx.font = 'bold 28px monospace';
        ctx.fillText(t.uid, infoX, qrY + 210, infoW);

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
          'Present this ticket at entry · Keep a JPEG or screenshot saved',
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
    if (!result) return;
    const blob = await renderTicketJpegBlob(result);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = `${result.uid}.jpg`;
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
      fd.set('agreed', agreed ? '1' : '0');

      const payPhoto = fd.get('payment_photo');
      if (payPhoto && typeof payPhoto === 'object' && payPhoto.size > 0) {
        const shrunkPay = await shrinkImage(payPhoto);
        fd.set('payment_photo', shrunkPay, 'payment.jpg');
      }

      const r = await fetch('/api/treasure-hunt/register', {
        method: 'POST',
        body: fd,
      });
      const d = await r.json();
      if (!r.ok) {
        setErr(d.error || 'Registration failed');
        setSubmitting(false);
        return;
      }
      const tRes = await fetch('/api/treasure-hunt/ticket/' + d.uid);
      const t = await tRes.json();
      setResult(t);

      renderTicketJpegBlob(t)
        .then((blob) => {
          const emailFd = new FormData();
          emailFd.append('ticket', blob, `${d.uid}.jpg`);
          return fetch(`/api/ticket/${d.uid}/email`, {
            method: 'POST',
            body: emailFd,
          });
        })
        .catch(() => {});
    } catch {
      setErr('Network problem, please try again');
      setSubmitting(false);
    }
  }

  return (
    <main style={{ maxWidth: 520, margin: '0 auto' }}>
      {!result && (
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
              letterSpacing: '0.28em',
              color: 'var(--lime)',
              textShadow: '0 0 18px rgba(183, 226, 78, 0.35)',
              marginTop: 6,
              textTransform: 'uppercase',
            }}
          >
            Treasure Hunt
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              marginTop: 14,
              padding: '8px 18px',
              borderRadius: 999,
              background:
                'linear-gradient(135deg, rgba(183, 226, 78, 0.22) 0%, rgba(123, 201, 61, 0.08) 100%)',
              border: '1px solid rgba(183, 226, 78, 0.45)',
              boxShadow: '0 0 24px rgba(183, 226, 78, 0.2)',
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'var(--ink-muted)',
              }}
            >
              Prize Pool
            </span>
            <span
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: 'var(--lime)',
                textShadow: '0 0 12px rgba(183, 226, 78, 0.45)',
              }}
            >
              ₹5,000
            </span>
          </div>
        </header>
      )}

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
            Treasure Hunt • Team Registration + Entry Pass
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
            Team Pass
          </span>
        </div>

        {!mounted ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
            Loading registration form...
          </div>
        ) : (slots.full || slots.closedByAdmin) && !result ? (
          <div style={{ padding: '24px 0', textAlign: 'center' }}>
            <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--warn)', margin: '0 0 8px' }}>
              {slots.closedByAdmin ? 'Registrations Closed' : 'All 20 Slots Full'}
            </h2>
            <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 14 }}>
              Treasure Hunt team registrations are currently closed.
            </p>
          </div>
        ) : !result ? (
          <form onSubmit={handleSubmit} className="registration-form">
            <input type="hidden" name="participants" value="4" />
            <div style={groupHeadingStyle}>Team Details</div>

            <div>
              <label style={labelStyle}>Team Name</label>
              <input
                name="team_name"
                type="text"
                placeholder="Enter your team name"
                required
                className="innozee-input"
              />
            </div>

            <div>
              <label style={labelStyle}>Team Leader Name</label>
              <input
                name="leader_name"
                type="text"
                placeholder="Enter team leader full name"
                required
                className="innozee-input"
              />
            </div>

            <div className="form-grid-2">
              <div>
                <label style={labelStyle}>Team Leader Phone</label>
                <input
                  name="leader_phone"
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
                <label style={labelStyle}>Place</label>
                <input
                  name="place"
                  type="text"
                  placeholder="e.g. Malappuram"
                  required
                  className="innozee-input"
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Team Leader Email</label>
              <input
                name="leader_email"
                type="email"
                placeholder="leader@example.com"
                required
                className="innozee-input"
              />
            </div>

            <div>
              <label style={labelStyle}>College Name (Optional)</label>
              <input
                name="college"
                type="text"
                placeholder="Your college name (optional)"
                className="innozee-input"
              />
            </div>

            <div style={groupHeadingStyle}>Team Members</div>

            <div className="form-grid-2">
              <div>
                <label style={labelStyle}>Member 2 Name</label>
                <input
                  name="member2"
                  type="text"
                  placeholder="Enter Member 2 full name"
                  required
                  className="innozee-input"
                />
              </div>
              <div>
                <label style={labelStyle}>Member 2 Phone</label>
                <input
                  name="member2_phone"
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
            </div>

            <div className="form-grid-2">
              <div>
                <label style={labelStyle}>Member 3 Name</label>
                <input
                  name="member3"
                  type="text"
                  placeholder="Enter Member 3 full name"
                  required
                  className="innozee-input"
                />
              </div>
              <div>
                <label style={labelStyle}>Member 3 Phone</label>
                <input
                  name="member3_phone"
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
            </div>

            <div className="form-grid-2">
              <div>
                <label style={labelStyle}>Member 4 Name</label>
                <input
                  name="member4"
                  type="text"
                  placeholder="Enter Member 4 full name"
                  required
                  className="innozee-input"
                />
              </div>
              <div>
                <label style={labelStyle}>Member 4 Phone</label>
                <input
                  name="member4_phone"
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
            </div>

            <div style={groupHeadingStyle}>Additional Details</div>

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
                <option value="0" style={{ background: '#0c1810', color: '#eef4ef' }}>
                  Not needed
                </option>
                <option value="1" style={{ background: '#0c1810', color: '#eef4ef' }}>
                  Needed (Boarding from Ramanattukara)
                </option>
              </select>
            </div>

            <div className="payment-panel">
              <div className="payment-total">
                <div>
                  <div className="payment-label">Total payable</div>
                  <div className="payment-amount">₹400</div>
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
                    Open GPay, PhonePe, or another UPI app with ₹400 filled in.
                  </p>
                  {payment ? (
                    <a className="upi-pay-link" href={payment.upiUri}>
                      Pay with UPI app
                    </a>
                  ) : paymentError ? (
                    <div className="payment-error" role="alert">
                      {paymentError}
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
                    Scan with your UPI app and confirm ₹400 before paying.
                  </p>
                  <div className="payment-qr-frame">
                    <img
                      className="payment-qr"
                      src="/api/qr/treasure-hunt"
                      alt="UPI payment QR for ₹400"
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

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(4, 10, 6, 0.45)',
                border: '1px solid var(--line-soft)',
                fontSize: 13,
                color: 'var(--ink-muted)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                required
                style={{ marginTop: 3, accentColor: 'var(--lime)' }}
              />
              <span>
                <strong style={{ color: 'var(--ink)' }}>
                  Rules &amp; Regulations Agreement:
                </strong>{' '}
                We agree to follow all INNOZEE 2026 Treasure Hunt rules,
                safety guidelines, and coordinator instructions.
              </span>
            </label>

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
              {submitting ? 'Registering Team...' : 'Register Team'}
            </button>
          </form>
        ) : (
          <div className="ticket-success">
            <header className="ticket-success-heading">
              <p className="ticket-success-kicker">Registration confirmed</p>
              <h2 className="ticket-success-title">Your Treasure Hunt pass is ready</h2>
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

                <h3 className="ticket-event-title">INNOZEE 2026</h3>
                <p className="ticket-event-subtitle">
                  Hustle Horizon · Treasure Hunt + Entry pass
                </p>

                <div className="ticket-details-grid">
                  <div className="ticket-detail">
                    <span>Team name</span>
                    <strong>{result.team_name}</strong>
                  </div>
                  <div className="ticket-detail">
                    <span>Team leader</span>
                    <strong>{result.leader_name}</strong>
                  </div>
                  <div className="ticket-detail">
                    <span>Pass type</span>
                    <strong>Treasure Hunt · {result.participants} Members</strong>
                  </div>
                  <div className="ticket-detail">
                    <span>Registration fee</span>
                    <strong>₹400</strong>
                  </div>
                  <div className="ticket-detail ticket-venue">
                    <span>Team members (4)</span>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        gap: '4px 14px',
                        marginTop: 2,
                      }}
                    >
                      <strong>1. {result.leader_name}</strong>
                      <strong>2. {result.member2}</strong>
                      <strong>3. {result.member3}</strong>
                      <strong>4. {result.member4}</strong>
                    </div>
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
                  {result.qr && (
                    <div className="ticket-entry-qr">
                      <img
                        src={result.qr}
                        alt={`Treasure Hunt QR code for ${result.team_name}`}
                      />
                    </div>
                  )}
                  <div className="ticket-entry-info">
                    <span className="ticket-entry-label">Admit four</span>
                    <strong className="ticket-attendee">{result.team_name}</strong>
                    <span className="ticket-id-label">Team ID</span>
                    <code className="ticket-id">{result.uid}</code>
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
            {!result.paid && (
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
