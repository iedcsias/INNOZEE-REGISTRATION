'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (r.ok) {
        router.push('/admin');
        router.refresh();
      } else {
        const d = await r.json();
        setError(d.error || 'Login failed');
      }
    } catch {
      setError('Network error, please try again');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="admin-theme"
      style={{
        display: 'grid',
        placeItems: 'center',
        minHeight: 'calc(100vh - 68px)',
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="innozee-card"
        style={{
          padding: 26,
          width: '100%',
          maxWidth: 360,
        }}
      >
        <div className="innozee-tag" style={{ marginBottom: 14 }}>
          INNOZEE 26 • ADMIN
        </div>
        <h1
          style={{
            fontFamily: 'var(--font-display), sans-serif',
            fontSize: 22,
            margin: '0 0 16px',
          }}
        >
          Admin Login
        </h1>
        <label
          htmlFor="p"
          style={{
            display: 'block',
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--ink-muted)',
            marginBottom: 6,
          }}
        >
          Password
        </label>
        <input
          id="p"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="innozee-input"
          suppressHydrationWarning
        />
        {error && (
          <div
            role="alert"
            style={{
              color: 'var(--danger)',
              background: 'var(--danger-bg)',
              borderRadius: 8,
              padding: '8px 10px',
              marginTop: 10,
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}
        <button
          disabled={loading}
          className="innozee-btn"
          style={{ width: '100%', marginTop: 16 }}
          suppressHydrationWarning
        >
          {loading ? 'Logging in...' : 'Log in'}
        </button>
      </form>
    </div>
  );
}
