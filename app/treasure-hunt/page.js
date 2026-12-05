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

  useEffect(() => {
    setMounted(true);
    fetch('/api/treasure-hunt/status')
      .then((r) => r.json())
      .then((s) => {
        if (typeof s.count === 'number') setSlots(s);
      })
      .catch(() => { });
    fetch('/api/upi-qr?amount=800')
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok || !d.upiUri) throw new Error(d.error || 'Unavailable');
        setPayment(d);
      })
      .catch(() => setPaymentError('Direct payment is unavailable. Scan the QR instead.'));
  }, []);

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
        ) : slots.full && !result ? (
          <div style={{ padding: '24px 0', textAlign: 'center' }}>
            <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--warn)', margin: '0 0 8px' }}>
              All 20 Slots Full
            </h2>
            <p style={{ margin: 0, color: 'var(--ink-muted)', fontSize: 14 }}>
              Treasure Hunt team registrations are now closed.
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
                  <div className="payment-amount">₹800</div>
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
                    Open GPay, PhonePe, or another UPI app with ₹800 filled in.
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
                    Scan with your UPI app and confirm ₹800 before paying.
                  </p>
                  <div className="payment-qr-frame">
                    <img
                      className="payment-qr"
                      src="/api/qr/treasure-hunt"
                      alt="UPI payment QR for ₹800"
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
          <div style={{ textAlign: 'center', padding: '14px 0' }}>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                color: 'var(--lime)',
                margin: '0 0 8px',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              Team Registered!
            </h2>
            <p style={{ margin: '0 0 14px', color: 'var(--ink-muted)', fontSize: 14 }}>
              {result.team_name} · Leader: {result.leader_name} ({result.participants}{' '}
              members)
            </p>
            {result.qr && (
              <div
                style={{
                  display: 'inline-block',
                  padding: 10,
                  borderRadius: 12,
                  background: '#fff',
                  marginBottom: 14,
                }}
              >
                <img
                  src={result.qr}
                  width={180}
                  height={180}
                  alt={`Treasure Hunt QR for ${result.team_name}`}
                  style={{ display: 'block' }}
                />
              </div>
            )}
            <br />
            <div
              style={{
                display: 'inline-block',
                padding: '10px 18px',
                borderRadius: 10,
                background: 'rgba(183, 226, 78, 0.14)',
                border: '1px solid var(--line)',
                fontFamily: 'monospace',
                fontSize: 22,
                fontWeight: 700,
                color: 'var(--lime)',
                letterSpacing: '0.08em',
              }}
            >
              {result.uid}
            </div>
            <p style={{ margin: '14px 0 0', color: 'var(--ink-muted)', fontSize: 13 }}>
              Important: Take a screenshot of this QR ticket. You must present it
              at the gate for Treasure Hunt entry.
            </p>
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
