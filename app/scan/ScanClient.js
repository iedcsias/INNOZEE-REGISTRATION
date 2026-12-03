'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { useRouter } from 'next/navigation';

const statusColors = {
  ok: { background: '#047857', color: '#fff', borderColor: '#34d399' },
  used: { background: '#92400e', color: '#fff', borderColor: '#fbbf24' },
  unpaid: { background: '#92400e', color: '#fff', borderColor: '#fbbf24' },
  invalid: { background: '#991b1b', color: '#fff', borderColor: '#f87171' },
};

export default function ScanClient() {
  const router = useRouter();
  const [manualId, setManualId] = useState('');
  const [camMsg, setCamMsg] = useState('');
  const [result, setResult] = useState({
    status: '',
    msg: 'Ready to scan',
    name: '',
    category: '',
    food: 0,
  });
  const busyRef = useRef(false);
  const scannerStartedRef = useRef(false);

  const checkTicket = useCallback(
    async (raw) => {
      const trimmed = String(raw || '').trim();
      if (busyRef.current || !trimmed) return;
      busyRef.current = true;
      try {
        const r = await fetch(
          '/api/admin/checkin/' + encodeURIComponent(trimmed),
          { method: 'POST' }
        );
        if (r.status === 401) {
          router.push('/login');
          return;
        }
        const d = await r.json();
        setResult(d);
        if (navigator.vibrate) {
          navigator.vibrate(d.status === 'ok' ? 100 : [200, 100, 200]);
        }
      } catch {
        setResult({ status: 'invalid', msg: 'Network error, try again' });
      }
      setTimeout(() => {
        busyRef.current = false;
      }, 2500);
    },
    [router]
  );

  const startScanner = useCallback(() => {
    if (scannerStartedRef.current) return;
    if (typeof window === 'undefined' || !window.Html5Qrcode) {
      setCamMsg('Scanner library did not load. You can type the ID below.');
      return;
    }
    scannerStartedRef.current = true;
    try {
      new window.Html5Qrcode('reader')
        .start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: 240 },
          (decoded) => checkTicket(decoded),
          () => {}
        )
        .catch(() => {
          setCamMsg(
            'Camera is not available. It needs HTTPS and camera permission. You can type the ID below.'
          );
        });
    } catch {
      setCamMsg('Scanner library did not load. You can type the ID below.');
    }
  }, [checkTicket]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.Html5Qrcode) {
      startScanner();
    }
  }, [startScanner]);

  function handleManualSubmit(e) {
    e.preventDefault();
    checkTicket(manualId);
    setManualId('');
  }

  const boxStyle = {
    marginTop: 14,
    padding: 18,
    borderRadius: 12,
    background: 'var(--surface)',
    border: '1px solid var(--line)',
    textAlign: 'center',
    minHeight: 110,
    ...(statusColors[result.status] || {}),
  };

  return (
    <div style={{ maxWidth: 460, margin: '0 auto' }}>
      <Script
        src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"
        strategy="afterInteractive"
        onLoad={startScanner}
        onError={() =>
          setCamMsg('Scanner library did not load. You can type the ID below.')
        }
      />

      <div className="innozee-tag" style={{ marginBottom: 10 }}>
        INNOZEE 26 • ENTRY
      </div>
      <h1
        style={{
          fontFamily: 'var(--font-display), sans-serif',
          fontSize: 24,
          margin: '0 0 14px',
        }}
      >
        Entry Scanner
      </h1>

      <div
        id="reader"
        style={{
          width: '100%',
          background: '#000',
          borderRadius: 14,
          border: '1px solid var(--line)',
          overflow: 'hidden',
          minHeight: 60,
        }}
      />
      {camMsg && (
        <div style={{ marginTop: 8, color: 'var(--ink-muted)', fontSize: 13 }}>
          {camMsg}
        </div>
      )}

      <div style={boxStyle}>
        <b style={{ display: 'block', fontSize: 22 }}>{result.msg}</b>
        <div style={{ marginTop: 4 }}>
          {result.name
            ? result.name + (result.category ? ` (${result.category})` : '')
            : ''}
        </div>
        <div style={{ fontSize: 13, opacity: 0.9 }}>
          {result.status === 'ok'
            ? result.food
              ? 'Food included'
              : 'No food'
            : ''}
        </div>
      </div>

      <form
        onSubmit={handleManualSubmit}
        style={{ display: 'flex', gap: 8, marginTop: 14 }}
      >
        <input
          value={manualId}
          onChange={(e) => setManualId(e.target.value)}
          placeholder="Type ticket ID, e.g. EVT-A1B2C3"
          aria-label="Ticket ID"
          autoComplete="off"
          className="innozee-input"
          style={{ flex: 1 }}
        />
        <button className="innozee-btn">Check</button>
      </form>

      <p style={{ marginTop: 18 }}>
        <Link href="/admin" style={{ color: 'var(--lime)', fontWeight: 600 }}>
          ← Back to admin
        </Link>
      </p>
    </div>
  );
}
