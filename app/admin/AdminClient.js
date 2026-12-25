'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const cardStyle = {
  background: '#ffffff',
  border: '1px solid #e5e7eb',
  borderRadius: 12,
  padding: 24,
  margin: '0 auto 20px',
  maxWidth: 1160,
  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.06)',
};

const sectionHeadingStyle = {
  fontSize: 16,
  fontWeight: 700,
  margin: '0 0 16px',
  color: '#111827',
};

const fieldLabelStyle = {
  display: 'block',
  fontSize: 12,
  fontWeight: 600,
  color: '#4b5563',
  marginBottom: 6,
};

const inputStyle = {
  width: '100%',
  height: 40,
  padding: '0 12px',
  border: '1px solid #d1d5db',
  borderRadius: 8,
  fontSize: 14,
  background: '#ffffff',
  color: '#111827',
};

const primaryBtnStyle = {
  height: 40,
  padding: '0 18px',
  border: 0,
  borderRadius: 8,
  background: '#111827',
  color: '#ffffff',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};

const secondaryBtnStyle = {
  height: 40,
  padding: '0 16px',
  border: '1px solid #d1d5db',
  borderRadius: 8,
  background: '#ffffff',
  color: '#111827',
  fontSize: 14,
  fontWeight: 600,
  cursor: 'pointer',
};

const smallBtnStyle = {
  padding: '5px 10px',
  border: '1px solid #d1d5db',
  borderRadius: 6,
  background: '#f9fafb',
  color: '#111827',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
};

const thStyle = {
  textAlign: 'left',
  padding: '12px 12px',
  borderBottom: '1px solid #e5e7eb',
  color: '#6b7280',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
  background: '#f9fafb',
};

const tdStyle = {
  padding: '12px 12px',
  borderBottom: '1px solid #f3f4f6',
  fontSize: 13,
  color: '#111827',
  verticalAlign: 'middle',
};

export default function AdminClient() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [regs, setRegs] = useState([]);
  const [vols, setVols] = useState([]);
  const [thRegs, setThRegs] = useState([]);
  const [stallRegs, setStallRegs] = useState([]);
  const [eventName, setEventName] = useState('');
  const [upi, setUpi] = useState('');
  const [fees, setFees] = useState({
    student: { nofood: 99, food: 199 },
    general: { nofood: 149, food: 249 },
  });
  const [vc, setVc] = useState('');
  const [vn, setVn] = useState('');
  const [vPct, setVPct] = useState('0');
  const [vm, setVm] = useState('');
  const [qrMode, setQrMode] = useState('upload');
  const [entryOpen, setEntryOpen] = useState(true);
  const [treasureHuntOpen, setTreasureHuntOpen] = useState(true);
  const [qrFiles, setQrFiles] = useState({});
  const [qrVersion, setQrVersion] = useState(0);
  const [qrMsg, setQrMsg] = useState('');
  const [uploadingTier, setUploadingTier] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [activeRegTab, setActiveRegTab] = useState('entry');
  const [confirmVolDelete, setConfirmVolDelete] = useState(null);
  const [ticketModal, setTicketModal] = useState(null);
  const canvasRef = useRef(null);
  const dialogRef = useRef(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/data', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setEventName(data.cfg.event);
      setUpi(data.cfg.upi);
      setFees(data.cfg.fees);
      setQrMode(data.cfg.qrMode || 'upload');
      setEntryOpen(data.cfg.entryOpen !== false);
      setTreasureHuntOpen(data.cfg.treasureHuntOpen !== false);
      setQrFiles(data.cfg.qrFiles || {});
      setRegs(data.regs || []);
      setVols(data.vols || []);
      setThRegs(data.thRegs || []);
      setStallRegs(data.stallRegs || []);
    } finally {
      setRefreshing(false);
    }
  }, [router]);

  useEffect(() => {
    setMounted(true);
    load();
  }, [load]);

  async function postJson(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async function saveCfg() {
    const r = await postJson('/api/admin/cfg', {
      event: eventName,
      upi,
      fees,
      qrMode,
      entryOpen,
      treasureHuntOpen,
    });
    if (r.ok) {
      setQrVersion((v) => v + 1);
      await load();
    }
  }

  async function toggleFormStatus(field) {
    const nextEntry = field === 'entryOpen' ? !entryOpen : entryOpen;
    const nextTh = field === 'treasureHuntOpen' ? !treasureHuntOpen : treasureHuntOpen;
    setEntryOpen(nextEntry);
    setTreasureHuntOpen(nextTh);
    const r = await postJson('/api/admin/cfg', {
      event: eventName,
      upi,
      fees,
      qrMode,
      entryOpen: nextEntry,
      treasureHuntOpen: nextTh,
    });
    if (!r.ok) {
      setEntryOpen(entryOpen);
      setTreasureHuntOpen(treasureHuntOpen);
    }
  }

  async function uploadQr(tier, file) {
    if (!file) return;
    setQrMsg('');
    setUploadingTier(tier);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch(`/api/admin/qr/${tier}`, {
        method: 'POST',
        body: fd,
      });
      const d = await r.json();
      if (!r.ok) {
        setQrMsg(d.error || 'Failed to upload QR');
      } else {
        setQrMsg('QR updated');
        setQrVersion((v) => v + 1);
        await load();
      }
    } catch {
      setQrMsg('Network error while uploading QR');
    } finally {
      setUploadingTier('');
    }
  }

  async function resetQr(tier) {
    setQrMsg('');
    await fetch(`/api/admin/qr/${tier}`, { method: 'DELETE' });
    setQrVersion((v) => v + 1);
    await load();
  }

  async function addVol() {
    const pct = Math.max(0, Math.min(100, Math.floor(Number(vPct) || 0)));
    const r = await postJson('/api/admin/volunteer', {
      code: vc,
      name: vn,
      discount_pct: pct,
    });
    const d = await r.json();
    setVm(r.ok ? '' : d.error || 'Failed to add volunteer');
    if (r.ok) {
      const newCode = vc.trim().toUpperCase();
      const newName = vn.trim();
      setVols((prev) => [
        { code: newCode, name: newName, points: 0, discount_pct: pct },
        ...prev,
      ]);
      setVc('');
      setVn('');
      setVPct('0');
    }
  }

  async function updateVolOffer(code, nextPct) {
    const pct = Math.max(0, Math.min(100, Math.floor(Number(nextPct) || 0)));
    setVm('');
    const prevVols = vols;
    setVols((prev) =>
      prev.map((v) => (v.code === code ? { ...v, discount_pct: pct } : v))
    );
    const r = await fetch('/api/admin/volunteer', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, discount_pct: pct }),
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      setVols(prevVols);
      setVm(d.error || 'Failed to update offer');
    }
  }

  async function deleteVol(code) {
    setVm('');
    const prevVols = vols;
    setVols((prev) => prev.filter((v) => v.code !== code));
    setConfirmVolDelete(null);
    const r = await fetch('/api/admin/volunteer', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      setVols(prevVols);
      setVm(d.error || 'Failed to delete volunteer');
    }
  }

  async function togglePaid(uid, nextPaid) {
    const isTh = uid.startsWith('TH-');
    const prevList = isTh ? thRegs : regs;
    const setter = isTh ? setThRegs : setRegs;

    setter((list) =>
      list.map((item) => (item.uid === uid ? { ...item, paid: nextPaid } : item))
    );

    try {
      const r = await postJson(`/api/admin/paid/${uid}`, { paid: nextPaid });
      if (!r.ok) {
        setter(prevList);
      }
    } catch {
      setter(prevList);
    }
  }

  function downloadCsv(filename, headers, rows, textCols = new Set()) {
    const esc = (v, colIdx) => {
      let s = String(v ?? '');
      if (textCols.has(colIdx) && s !== '') {
        s = `="${s.replace(/"/g, '""')}"`;
        return s;
      }
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv =
      '\uFEFF' +
      [
        headers.map((h) => esc(h, -1)).join(','),
        ...rows.map((r) => r.map((v, i) => esc(v, i)).join(',')),
      ].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportActiveToExcel() {
    const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-IN') : '');
    if (activeRegTab === 'entry') {
      downloadCsv(
        'entry-registrations.csv',
        [
          'Ticket ID',
          'Type',
          'Name',
          'Email',
          'Phone',
          'Place',
          'College / Role',
          'Department',
          'Food',
          'Bus',
          'Amount',
          'Txn ID',
          'Referral',
          'Payment',
          'Entry',
          'Checked At',
          'Created At',
        ],
        regs.map((r) => [
          r.uid,
          r.category,
          r.name,
          r.email,
          r.phone,
          r.place,
          r.college || r.occupation || '',
          r.department || '',
          r.food ? 'Yes' : 'No',
          r.bus ? 'Needed' : 'No',
          r.amount,
          r.txn,
          r.referral || '',
          r.paid ? 'Paid' : 'Pending',
          r.checked_in ? 'Checked in' : 'Not yet',
          fmtDate(r.checked_at),
          fmtDate(r.created),
        ]),
        new Set([4, 11])
      );
    } else if (activeRegTab === 'treasure') {
      downloadCsv(
        'treasure-hunt-teams.csv',
        [
          'Team ID',
          'Team Name',
          'Leader Name',
          'Leader Email',
          'Leader Phone',
          'Place',
          'College',
          'Member 2',
          'Member 2 Phone',
          'Member 3',
          'Member 3 Phone',
          'Member 4',
          'Member 4 Phone',
          'Bus',
          'Txn ID',
          'Payment',
          'Entry',
          'Checked At',
          'Created At',
        ],
        thRegs.map((t) => [
          t.uid,
          t.team_name,
          t.leader_name,
          t.leader_email,
          t.leader_phone,
          t.place,
          t.college || '',
          t.member2 || '',
          t.member2_phone || '',
          t.member3 || '',
          t.member3_phone || '',
          t.member4 || '',
          t.member4_phone || '',
          t.bus ? 'Needed' : 'No',
          t.txn,
          t.paid ? 'Paid' : 'Pending',
          t.checked_in ? 'Checked in' : 'Not yet',
          fmtDate(t.checked_at),
          fmtDate(t.created),
        ]),
        new Set([4, 8, 10, 12, 14])
      );
    } else {
      downloadCsv(
        'stall-registrations.csv',
        [
          'Stall ID',
          'Name',
          'Place',
          'Contact',
          'Business / Brand',
          'Category',
          'Duration',
          'About Business',
          'Electricity',
          'Additional Requirements',
          'Created At',
        ],
        stallRegs.map((s) => [
          s.uid,
          s.name,
          s.place,
          s.contact,
          s.business_name,
          s.business_category,
          s.business_duration,
          s.business_about,
          s.electricity ? 'Yes' : 'No',
          s.additional_requirements || '',
          fmtDate(s.created),
        ]),
        new Set([3])
      );
    }
  }

  async function logout() {
    await postJson('/api/logout', {});
    router.push('/login');
    router.refresh();
  }

  async function openTicket(uid, phone) {
    const res = await fetch(`/api/ticket/${uid}`);
    const t = await res.json();
    const img = new Image();
    img.onload = () => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      c.width = 480;
      c.height = 600;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 480, 600);
      ctx.drawImage(img, 40, 40, 400, 400);
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px system-ui,sans-serif';
      ctx.fillText(t.name, 240, 490, 420);
      ctx.font = '24px system-ui,sans-serif';
      ctx.fillText(t.uid, 240, 530);
      ctx.fillText(
        eventName + (t.paid ? '' : ' (payment pending)'),
        240,
        568,
        420
      );
      setTicketModal({
        dataUrl: c.toDataURL('image/png'),
        filename: `${t.uid}.png`,
        waHref: `https://wa.me/${phone.length === 10 ? '91' + phone : phone}`,
      });
      dialogRef.current?.showModal();
    };
    img.src = t.qr;
  }

  const paidRegs = regs.filter((r) => Number(r.paid) === 1);
  const paidThRegs = thRegs.filter((t) => Number(t.paid) === 1);
  const totalRegistrations = regs.length + thRegs.length;
  const totalPaid = paidRegs.length + paidThRegs.length;
  const totalVerified =
    paidRegs.reduce((sum, r) => sum + Number(r.amount || 0), 0) +
    paidThRegs.length * 400;
  const checkedInCount =
    regs.filter((r) => Number(r.checked_in) === 1).length +
    thRegs.filter((t) => Number(t.checked_in) === 1).length;
  const busNeededCount =
    regs.filter((r) => Number(r.bus) === 1).length +
    thRegs.filter((t) => Number(t.bus) === 1).length * 4;

  const stats = [
    { label: 'Registrations', value: totalRegistrations },
    { label: 'Paid', value: totalPaid },
    { label: 'Verified Revenue', value: `₹${totalVerified}` },
    { label: 'Checked In', value: checkedInCount },
    { label: 'Bus Needed', value: busNeededCount },
  ];

  if (!mounted) {
    return (
      <div
        style={{
          minHeight: '100vh',
          margin: '-24px -16px -48px',
          padding: '24px 16px 48px',
          background: '#f3f4f6',
          color: '#111827',
        }}
      />
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        margin: '-24px -16px -48px',
        padding: '24px 16px 48px',
        background: '#f3f4f6',
        color: '#111827',
      }}
    >
      <main style={{ maxWidth: 1160, margin: '0 auto' }}>
        {/* Header & Stats */}
        <section style={cardStyle}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 16,
              marginBottom: 20,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: '#6b7280',
                  marginBottom: 4,
                }}
              >
                Admin Portal
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: '#111827' }}>
                Dashboard
              </h1>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => toggleFormStatus('entryOpen')}
                style={{
                  ...secondaryBtnStyle,
                  background: entryOpen ? '#ecfdf5' : '#fef2f2',
                  color: entryOpen ? '#047857' : '#b91c1c',
                  borderColor: entryOpen ? '#a7f3d0' : '#fecaca',
                }}
              >
                Entry Pass: {entryOpen ? 'Open' : 'Closed'}
              </button>
              <button
                type="button"
                onClick={() => toggleFormStatus('treasureHuntOpen')}
                style={{
                  ...secondaryBtnStyle,
                  background: treasureHuntOpen ? '#ecfdf5' : '#fef2f2',
                  color: treasureHuntOpen ? '#047857' : '#b91c1c',
                  borderColor: treasureHuntOpen ? '#a7f3d0' : '#fecaca',
                }}
              >
                Treasure Hunt: {treasureHuntOpen ? 'Open' : 'Closed'}
              </button>
              <button
                type="button"
                style={secondaryBtnStyle}
                onClick={load}
                disabled={refreshing}
              >
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </button>
              <Link
                href="/scan"
                style={{
                  ...primaryBtnStyle,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                Open Entry Scanner
              </Link>
              <button style={secondaryBtnStyle} onClick={logout}>
                Log out
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: 12,
            }}
          >
            {stats.map((s) => (
              <div
                key={s.label}
                style={{
                  padding: '14px 16px',
                  borderRadius: 10,
                  background: '#f9fafb',
                  border: '1px solid #e5e7eb',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: '#6b7280',
                    marginBottom: 4,
                  }}
                >
                  {s.label}
                </div>
                <div
                  style={{
                    fontSize: 24,
                    fontWeight: 700,
                    lineHeight: 1.1,
                    color: '#111827',
                  }}
                >
                  {s.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Event & Fees */}
        <section style={cardStyle}>
          <h2 style={sectionHeadingStyle}>Event &amp; Fees</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: 14,
              alignItems: 'end',
            }}
          >
            <div>
              <label style={fieldLabelStyle}>Event name</label>
              <input
                style={inputStyle}
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
              />
            </div>
            <div>
              <label style={fieldLabelStyle}>UPI ID</label>
              <input
                style={inputStyle}
                value={upi}
                onChange={(e) => setUpi(e.target.value)}
              />
            </div>
            {[
              ['student', 'nofood', 'Student (No food)'],
              ['student', 'food', 'Student (With food)'],
              ['general', 'nofood', 'General (No food)'],
              ['general', 'food', 'General (With food)'],
            ].map(([cat, key, label]) => (
              <div key={`${cat}_${key}`}>
                <label style={fieldLabelStyle}>{label}</label>
                <input
                  type="number"
                  style={inputStyle}
                  value={fees[cat][key]}
                  onChange={(e) =>
                    setFees((prev) => ({
                      ...prev,
                      [cat]: { ...prev[cat], [key]: Number(e.target.value) },
                    }))
                  }
                />
              </div>
            ))}
          </div>
          <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <label style={{ ...fieldLabelStyle, marginBottom: 0 }}>Payment QR Mode</label>
              <select
                style={{ ...inputStyle, width: 260 }}
                value={qrMode}
                onChange={(e) => setQrMode(e.target.value)}
              >
                <option value="upload">Uploaded QR Images</option>
                <option value="upi">Direct UPI QR (Auto from UPI ID &amp; Amount)</option>
              </select>
            </div>
            <button style={primaryBtnStyle} onClick={saveCfg}>
              Save Changes
            </button>
          </div>
        </section>

        {/* Payment QR Codes */}
        <section style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ ...sectionHeadingStyle, margin: 0 }}>Payment QR Codes</h2>
            {qrMsg && (
              <span style={{ fontSize: 13, fontWeight: 600, color: '#047857' }}>
                {qrMsg}
              </span>
            )}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 14,
            }}
          >
            {[
              ['student', 'nofood', 'Student • No food'],
              ['student', 'food', 'Student • With food'],
              ['general', 'nofood', 'General • No food'],
              ['general', 'food', 'General • With food'],
            ].map(([cat, key, label]) => {
              const tier = `${cat}-${key}`;
              const hasCustom = Boolean(qrFiles[tier]);
              if (!mounted) {
    return (
      <div
        style={{
          minHeight: '100vh',
          margin: '-24px -16px -48px',
          padding: '24px 16px 48px',
          background: '#f3f4f6',
          color: '#111827',
        }}
      />
    );
  }

  return (
                <div
                  key={tier}
                  style={{
                    padding: 16,
                    borderRadius: 10,
                    background: '#f9fafb',
                    border: '1px solid #e5e7eb',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 10,
                    textAlign: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#111827' }}>
                      {label}
                    </div>
                    <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
                      Amount: <strong style={{ color: '#111827' }}>₹{fees[cat][key]}</strong>
                    </div>
                  </div>

                  <div
                    style={{
                      padding: 8,
                      borderRadius: 8,
                      background: '#ffffff',
                      border: '1px solid #e5e7eb',
                    }}
                  >
                    <img
                      src={`/api/qr/${tier}?v=${qrVersion}`}
                      alt={`${label} QR`}
                      style={{ width: 120, height: 120, objectFit: 'contain', display: 'block' }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <label
                      style={{
                        ...smallBtnStyle,
                        display: 'inline-flex',
                        alignItems: 'center',
                        cursor: uploadingTier === tier ? 'wait' : 'pointer',
                      }}
                    >
                      {uploadingTier === tier ? 'Uploading...' : 'Upload QR'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: 'none' }}
                        disabled={uploadingTier === tier}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) uploadQr(tier, f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {hasCustom && (
                      <button
                        type="button"
                        style={smallBtnStyle}
                        onClick={() => resetQr(tier)}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Volunteers */}
        <section style={cardStyle}>
          <h2 style={sectionHeadingStyle}>Volunteers</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 14,
              alignItems: 'end',
              maxWidth: 760,
            }}
          >
            <div>
              <label style={fieldLabelStyle}>Referral code</label>
              <input
                style={inputStyle}
                placeholder="e.g. VOL01"
                value={vc}
                onChange={(e) => setVc(e.target.value)}
              />
            </div>
            <div>
              <label style={fieldLabelStyle}>Volunteer name</label>
              <input
                style={inputStyle}
                placeholder="Full name"
                value={vn}
                onChange={(e) => setVn(e.target.value)}
              />
            </div>
            <div>
              <label style={fieldLabelStyle}>Offer (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                style={inputStyle}
                placeholder="0"
                value={vPct}
                onChange={(e) => setVPct(e.target.value)}
              />
            </div>
            <button style={primaryBtnStyle} onClick={addVol}>
              Add Volunteer
            </button>
          </div>
          {vm && (
            <div style={{ marginTop: 10, color: '#dc2626', fontSize: 13 }}>
              {vm}
            </div>
          )}
          <div
            style={{
              overflowX: 'auto',
              overflowY: 'auto',
              maxHeight: 260,
              marginTop: 18,
              border: '1px solid #e5e7eb',
              borderRadius: 8,
            }}
          >
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 460 }}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, position: 'sticky', top: 0, zIndex: 1 }}>Code</th>
                  <th style={{ ...thStyle, position: 'sticky', top: 0, zIndex: 1 }}>Name</th>
                  <th style={{ ...thStyle, position: 'sticky', top: 0, zIndex: 1 }}>Offer</th>
                  <th style={{ ...thStyle, position: 'sticky', top: 0, zIndex: 1 }}>Points</th>
                  <th style={{ ...thStyle, position: 'sticky', top: 0, zIndex: 1 }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {vols.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ ...tdStyle, color: '#6b7280' }}>
                      No volunteers added yet.
                    </td>
                  </tr>
                ) : (
                  vols.map((v) => (
                    <tr key={v.code}>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{v.code}</td>
                      <td style={tdStyle}>{v.name}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            defaultValue={v.discount_pct || 0}
                            key={`${v.code}-${v.discount_pct || 0}`}
                            onBlur={(e) => {
                              const val = Math.max(0, Math.min(100, Math.floor(Number(e.target.value) || 0)));
                              if (val !== (v.discount_pct || 0)) {
                                updateVolOffer(v.code, val);
                              }
                            }}
                            style={{
                              width: 58,
                              height: 28,
                              padding: '0 6px',
                              border: '1px solid #d1d5db',
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 600,
                              color: '#047857',
                              background: '#ffffff',
                            }}
                          />
                          <span style={{ fontSize: 12, color: '#6b7280' }}>%</span>
                        </div>
                      </td>
                      <td style={tdStyle}>{v.points}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          style={{
                            ...smallBtnStyle,
                            color: '#b91c1c',
                            borderColor: '#fecaca',
                            background: '#fef2f2',
                          }}
                          onClick={() => setConfirmVolDelete(v)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section Tabs: Entry / Treasure Hunt / Stall */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            margin: '0 auto 14px',
            maxWidth: 1160,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              { id: 'entry', label: `Entry (${regs.length})` },
              { id: 'treasure', label: `Treasure Hunt (${thRegs.length}/20)` },
              { id: 'stall', label: `Stall (${stallRegs.length})` },
            ].map((tab) => {
              const active = activeRegTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveRegTab(tab.id)}
                  style={active ? primaryBtnStyle : secondaryBtnStyle}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={exportActiveToExcel}
            style={{
              ...secondaryBtnStyle,
              background: '#ecfdf5',
              color: '#047857',
              borderColor: '#a7f3d0',
            }}
          >
            Export to Excel
          </button>
        </div>

        {/* Registrations */}
        {activeRegTab === 'entry' && (
        <section style={cardStyle}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <h2 style={{ ...sectionHeadingStyle, margin: 0 }}>
              Registrations
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 280px', maxWidth: 420 }}>
              <input
                type="search"
                style={inputStyle}
                placeholder="Search ID, name, phone, email, txn, college..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  style={secondaryBtnStyle}
                  onClick={() => setSearch('')}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 1040 }}>
              <thead>
                <tr>
                  {[
                    'ID',
                    'Type',
                    'Attendee',
                    'Phone',
                    'Place',
                    'College / Role',
                    'Department',
                    'Food',
                    'Bus',
                    'Amount',
                    'Txn ID',
                    'Referral',
                    'ID Photo',
                    'Payment SS',
                    'Payment',
                    'Entry',
                    'Ticket',
                  ].map((h) => (
                    <th key={h} style={thStyle}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const q = search.trim().toLowerCase();
                  const filteredRegs = q
                    ? regs.filter((r) =>
                        [
                          r.uid,
                          r.category,
                          r.name,
                          r.email,
                          r.phone,
                          r.place,
                          r.college,
                          r.department,
                          r.occupation,
                          r.txn,
                          r.referral,
                        ]
                          .filter(Boolean)
                          .some((v) => String(v).toLowerCase().includes(q))
                      )
                    : regs;

                  if (filteredRegs.length === 0) {
                    return (
                      <tr>
                        <td colSpan={17} style={{ ...tdStyle, color: '#6b7280' }}>
                          {regs.length === 0
                            ? 'No registrations yet.'
                            : 'No matching registrations.'}
                        </td>
                      </tr>
                    );
                  }

                  return filteredRegs.map((r) => (
                    <tr key={r.uid}>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {r.uid}
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          whiteSpace: 'nowrap',
                          textTransform: 'capitalize',
                        }}
                      >
                        {r.category}
                      </td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 600 }}>{r.name}</div>
                        <div style={{ color: '#6b7280', fontSize: 12 }}>
                          {r.email}
                        </div>
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>{r.phone}</td>
                      <td style={tdStyle}>{r.place}</td>
                      <td style={tdStyle}>{r.college || r.occupation}</td>
                      <td style={tdStyle}>{r.department || '—'}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {r.food ? 'Yes' : 'No'}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {r.bus ? 'Needed' : 'No'}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontWeight: 600 }}>
                        ₹{r.amount}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>{r.txn}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {r.referral || '—'}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {r.photo ? (
                          <a
                            href={`/api/admin/photo/${encodeURIComponent(r.photo)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#111827', fontWeight: 600 }}
                          >
                            View
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {r.payment_photo ? (
                          <a
                            href={`/api/admin/photo/${encodeURIComponent(r.payment_photo)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#111827', fontWeight: 600 }}
                          >
                            View
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <button
                            style={smallBtnStyle}
                            onClick={() => togglePaid(r.uid, r.paid ? 0 : 1)}
                          >
                            {r.paid ? 'Mark unpaid' : 'Mark paid'}
                          </button>
                          <span
                            style={{
                              color: r.paid ? '#047857' : '#b45309',
                              fontWeight: 600,
                              fontSize: 12,
                            }}
                          >
                            {r.paid ? 'Paid' : 'Pending'}
                          </span>
                        </div>
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {r.checked_in
                          ? 'Checked in ' +
                            new Date(r.checked_at).toLocaleString()
                          : 'Not yet'}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        <button
                          style={smallBtnStyle}
                          onClick={() => openTicket(r.uid, r.phone)}
                        >
                          Ticket
                        </button>
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </section>
        )}

        {/* Treasure Hunt Teams */}
        {activeRegTab === 'treasure' && (
        <section style={cardStyle}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <h2 style={{ ...sectionHeadingStyle, margin: 0 }}>
              Treasure Hunt Teams
            </h2>
            <span
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                background: thRegs.length >= 20 ? '#fef2f2' : '#ecfdf5',
                color: thRegs.length >= 20 ? '#b91c1c' : '#047857',
                border: `1px solid ${thRegs.length >= 20 ? '#fecaca' : '#a7f3d0'}`,
              }}
            >
              Slots: {thRegs.length} / 20
            </span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 1040 }}>
              <thead>
                <tr>
                  {[
                    'Team ID',
                    'Team Name',
                    'Leader',
                    'Phone',
                    'Place',
                    'Members',
                    'Bus',
                    'Txn ID',
                    'Payment SS',
                    'Payment',
                    'Entry',
                  ].map((h) => (
                    <th key={h} style={thStyle}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {thRegs.length === 0 ? (
                  <tr>
                    <td colSpan={11} style={{ ...tdStyle, color: '#6b7280' }}>
                      No Treasure Hunt teams registered yet.
                    </td>
                  </tr>
                ) : (
                  thRegs.map((t) => (
                    <tr key={t.uid}>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {t.uid}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{t.team_name}</td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 600 }}>{t.leader_name}</div>
                        <div style={{ color: '#6b7280', fontSize: 12 }}>
                          {t.leader_email}
                        </div>
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {t.leader_phone}
                      </td>
                      <td style={tdStyle}>{t.place}</td>
                      <td style={tdStyle}>
                        {[
                          [t.member2, t.member2_phone],
                          [t.member3, t.member3_phone],
                          [t.member4, t.member4_phone],
                        ]
                          .filter(([name]) => Boolean(name))
                          .map(([name, phone]) =>
                            phone ? `${name} (${phone})` : name
                          )
                          .join(', ')}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {t.bus ? 'Needed' : 'No'}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>{t.txn}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {t.payment_photo ? (
                          <a
                            href={`/api/admin/photo/${encodeURIComponent(t.payment_photo)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#111827', fontWeight: 600 }}
                          >
                            View
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <button
                            style={smallBtnStyle}
                            onClick={() => togglePaid(t.uid, t.paid ? 0 : 1)}
                          >
                            {t.paid ? 'Mark unpaid' : 'Mark paid'}
                          </button>
                          <span
                            style={{
                              color: t.paid ? '#047857' : '#b45309',
                              fontWeight: 600,
                              fontSize: 12,
                            }}
                          >
                            {t.paid ? 'Paid' : 'Pending'}
                          </span>
                        </div>
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {t.checked_in
                          ? 'Checked in ' +
                            new Date(t.checked_at).toLocaleString()
                          : 'Not yet'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
        )}

        {/* Stall Registrations */}
        {activeRegTab === 'stall' && (
        <section style={cardStyle}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <h2 style={{ ...sectionHeadingStyle, margin: 0 }}>
              Stall Registrations ({stallRegs.length})
            </h2>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 1040 }}>
              <thead>
                <tr>
                  {[
                    'Stall ID',
                    'Name',
                    'Place',
                    'Contact',
                    'Business / Brand',
                    'Category',
                    'Duration',
                    'About Business',
                    'Electricity',
                    'Additional Req.',
                  ].map((h) => (
                    <th key={h} style={thStyle}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stallRegs.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ ...tdStyle, color: '#6b7280' }}>
                      No stall registrations yet.
                    </td>
                  </tr>
                ) : (
                  stallRegs.map((s) => (
                    <tr key={s.uid}>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {s.uid}
                      </td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{s.name}</td>
                      <td style={tdStyle}>{s.place}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>{s.contact}</td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{s.business_name}</td>
                      <td style={tdStyle}>{s.business_category}</td>
                      <td style={tdStyle}>{s.business_duration}</td>
                      <td style={{ ...tdStyle, minWidth: 240, maxWidth: 340 }}>
                        {s.business_about}
                      </td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap' }}>
                        {s.electricity ? 'Yes' : 'No'}
                      </td>
                      <td style={{ ...tdStyle, minWidth: 160 }}>
                        {s.additional_requirements || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
        )}

        {confirmVolDelete && (
          <div
            role="dialog"
            aria-modal="true"
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(17, 24, 39, 0.5)',
              display: 'grid',
              placeItems: 'center',
              padding: 16,
              zIndex: 50,
            }}
          >
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e5e7eb',
                borderRadius: 12,
                padding: 22,
                width: '100%',
                maxWidth: 360,
                boxShadow: '0 20px 40px rgba(0,0,0,0.15)',
              }}
            >
              <h3 style={{ margin: '0 0 8px', fontSize: 17, color: '#111827' }}>
                Are you sure?
              </h3>
              <p style={{ margin: '0 0 18px', fontSize: 13, color: '#4b5563' }}>
                Delete referral code <strong>{confirmVolDelete.code}</strong> ({confirmVolDelete.name})?
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  style={secondaryBtnStyle}
                  onClick={() => setConfirmVolDelete(null)}
                >
                  No
                </button>
                <button
                  type="button"
                  style={{ ...primaryBtnStyle, background: '#dc2626' }}
                  onClick={() => deleteVol(confirmVolDelete.code)}
                >
                  Yes
                </button>
              </div>
            </div>
          </div>
        )}

        <dialog
          ref={dialogRef}
          style={{
            border: '1px solid #e5e7eb',
            borderRadius: 14,
            padding: 20,
            textAlign: 'center',
            background: '#ffffff',
            color: '#111827',
          }}
        >
          <canvas
            ref={canvasRef}
            style={{ width: 300, maxWidth: '100%', borderRadius: 8 }}
          />
          <p style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 14 }}>
            {ticketModal && (
              <>
                <a href={ticketModal.dataUrl} download={ticketModal.filename}>
                  <button type="button" style={primaryBtnStyle}>
                    Download PNG
                  </button>
                </a>
                <a
                  href={ticketModal.waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <button type="button" style={secondaryBtnStyle}>
                    Open WhatsApp
                  </button>
                </a>
              </>
            )}
            <button
              type="button"
              style={secondaryBtnStyle}
              onClick={() => dialogRef.current?.close()}
            >
              Close
            </button>
          </p>
        </dialog>
      </main>
    </div>
  );
}
