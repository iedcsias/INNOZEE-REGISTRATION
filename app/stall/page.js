'use client';

import { useEffect, useState } from 'react';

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

export default function StallPage() {
  const [mounted, setMounted] = useState(false);
  const [electricity, setElectricity] = useState('0');
  const [about, setAbout] = useState('');
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const wordCount = about.trim() ? about.trim().split(/\s+/).length : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setErr('');

    if (wordCount > 500) {
      setErr('Business description must be under 500 words.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData(e.currentTarget);
      const payload = {
        name: fd.get('name'),
        place: fd.get('place'),
        contact: fd.get('contact'),
        business_name: fd.get('business_name'),
        business_category: fd.get('business_category'),
        business_duration: fd.get('business_duration'),
        business_about: about,
        electricity,
        additional_requirements: fd.get('additional_requirements'),
      };

      const r = await fetch('/api/stall/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) {
        setErr(d.error || 'Registration failed');
        setSubmitting(false);
        return;
      }
      setResult(d);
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
            Stall Booking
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
          <span className="innozee-tag">Stall Registration</span>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 11,
              letterSpacing: '0.16em',
              color: 'var(--ink-dim)',
              textTransform: 'uppercase',
            }}
          >
            Stall Pass
          </span>
        </div>

        {!mounted ? (
          <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--ink-muted)' }}>
            Loading stall registration form...
          </div>
        ) : !result ? (
          <form onSubmit={handleSubmit} className="registration-form">
            <div style={groupHeadingStyle}>Stall</div>

            <div>
              <label style={labelStyle}>Name</label>
              <input
                name="name"
                type="text"
                placeholder="Enter your full name"
                required
                className="innozee-input"
              />
            </div>

            <div className="form-grid-2">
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
              <div>
                <label style={labelStyle}>Contact</label>
                <input
                  name="contact"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  pattern="\d{10}"
                  title="Enter a valid 10-digit contact number"
                  placeholder="10-digit mobile"
                  required
                  onInput={(e) => {
                    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
                  }}
                  className="innozee-input"
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Name of Business / Brand</label>
              <input
                name="business_name"
                type="text"
                placeholder="Enter your business or brand name"
                required
                className="innozee-input"
              />
            </div>

            <div>
              <label style={labelStyle}>Type / Category of Business / Brand</label>
              <input
                name="business_category"
                type="text"
                placeholder="e.g. Fashion, Food, Crafts, Tech..."
                required
                className="innozee-input"
              />
            </div>

            <div>
              <label style={labelStyle}>
                How long have you been running this business? (If New, Mention)
              </label>
              <input
                name="business_duration"
                type="text"
                placeholder="e.g. 2 years, or New"
                required
                className="innozee-input"
              />
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: 8,
                }}
              >
                <label style={labelStyle}>
                  Tell us about your business and what you aim to achieve through this stall
                </label>
              </div>
              <textarea
                name="business_about"
                rows={4}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Less than 500 words..."
                required
                className="innozee-input"
                style={{ height: 'auto', padding: '10px 12px', resize: 'vertical' }}
              />
              <div
                style={{
                  marginTop: 4,
                  fontSize: 11,
                  textAlign: 'right',
                  color: wordCount > 500 ? 'var(--danger)' : 'var(--ink-dim)',
                }}
              >
                {wordCount} / 500 words
              </div>
            </div>

            <div style={groupHeadingStyle}>Stall Details</div>

            <div>
              <label style={labelStyle}>Will you need electricity?</label>
              <select
                name="electricity"
                value={electricity}
                onChange={(e) => setElectricity(e.target.value)}
                className="innozee-input"
              >
                <option value="0" style={{ background: '#0c1810', color: '#eef4ef' }}>
                  No
                </option>
                <option value="1" style={{ background: '#0c1810', color: '#eef4ef' }}>
                  Yes
                </option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>
                Any additional requirements? (If yes mention)
              </label>
              <textarea
                name="additional_requirements"
                rows={3}
                placeholder="Optional — mention any tables, space, or setup requirements"
                className="innozee-input"
                style={{ height: 'auto', padding: '10px 12px', resize: 'vertical' }}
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
              {submitting ? 'Submitting...' : 'Book Stall'}
            </button>
          </form>
        ) : (
          <div style={{ textAlign: 'center', padding: '14px 4px' }}>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                color: 'var(--lime)',
                margin: '0 0 8px',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                fontSize: 24,
              }}
            >
              Stall Request Received!
            </h2>
            <p style={{ margin: '0 0 14px', color: 'var(--ink-muted)', fontSize: 14 }}>
              Thank you, <strong style={{ color: 'var(--ink)' }}>{result.name}</strong> ({result.business_name}).
              <br />
              Our team will contact you shortly.
            </p>

            <div
              style={{
                display: 'inline-block',
                padding: '8px 16px',
                borderRadius: 10,
                background: 'rgba(183, 226, 78, 0.14)',
                border: '1px solid var(--line)',
                fontFamily: 'monospace',
                fontSize: 18,
                fontWeight: 700,
                color: 'var(--lime)',
                letterSpacing: '0.08em',
                marginBottom: 18,
              }}
            >
              {result.uid}
            </div>

            <div
              style={{
                textAlign: 'left',
                padding: '14px 16px',
                borderRadius: 12,
                background: 'rgba(4, 10, 6, 0.5)',
                border: '1px solid var(--line-soft)',
                fontSize: 13,
                color: 'var(--ink-muted)',
                lineHeight: 1.7,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color: 'var(--lime)',
                  marginBottom: 6,
                }}
              >
                For any assistance, contact:
              </div>
              <div>
                <strong style={{ color: 'var(--ink)' }}>Ahamed Ali:</strong>{' '}
                <a href="tel:+917012408832" style={{ color: 'var(--lime)', textDecoration: 'none' }}>
                  +91 70124 08832
                </a>
              </div>
              <div>
                <strong style={{ color: 'var(--ink)' }}>Sheza Pm:</strong>{' '}
                <a href="tel:+917012784133" style={{ color: 'var(--lime)', textDecoration: 'none' }}>
                  +91 70127 84133
                </a>
              </div>
            </div>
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
