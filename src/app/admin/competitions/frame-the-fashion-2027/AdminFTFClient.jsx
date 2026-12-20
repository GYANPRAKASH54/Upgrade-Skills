'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Download,
  RefreshCw,
  Award,
  Check,
  X,
  Lock,
  Unlock,
  Send,
} from 'lucide-react';
import {
  FTF_CATEGORIES,
  FTF_CATEGORY_MAP,
  FTF_INDIAN_STATES,
  FTF_SLUG,
  FTF_TROPHY_STATUSES,
  formatISTDate,
  formatISTDateInput,
} from '@/lib/ftf/constants';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

export default function AdminFTFClient({ initialData }) {
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState('overview');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Registration filters
  const [filters, setFilters] = useState({ search: '', category: '', state: '', paymentStatus: '' });

  // Settings form
  const [settings, setSettings] = useState(() => ({
    status: initialData.competition.status,
    packagePrice: initialData.competition.packagePrice,
    contactEmail: initialData.competition.contactEmail || '',
    rules: initialData.competition.rules || '',
    registrationStartDate: formatISTDateInput(initialData.competition.registrationStartDate),
    registrationEndDate: formatISTDateInput(initialData.competition.registrationEndDate),
    submissionDeadline: formatISTDateInput(initialData.competition.submissionDeadline),
    evaluationStartDate: formatISTDateInput(initialData.competition.evaluationStartDate),
    evaluationEndDate: formatISTDateInput(initialData.competition.evaluationEndDate),
    resultDate: formatISTDateInput(initialData.competition.resultDate),
    certificateDate: formatISTDateInput(initialData.competition.certificateDate),
    trophyDispatchDate: formatISTDateInput(initialData.competition.trophyDispatchDate),
  }));

  // Announcements & Jury forms
  const [announcement, setAnnouncement] = useState({ title: '', message: '' });
  const [juryEmail, setJuryEmail] = useState('');

  // Inline rejection reasons & trophy edits
  const [rejectReasons, setRejectReasons] = useState({});
  const [trophyEdits, setTrophyEdits] = useState({});

  const reloadData = useCallback(async (overrideFilters) => {
    const f = overrideFilters || filters;
    const qs = new URLSearchParams();
    if (f.search) qs.set('search', f.search);
    if (f.category) qs.set('category', f.category);
    if (f.state) qs.set('state', f.state);
    if (f.paymentStatus) qs.set('paymentStatus', f.paymentStatus);

    const res = await fetch(`/api/admin/competitions/${FTF_SLUG}?${qs.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      setData(json);
    }
  }, [filters]);

  const postAction = async (payload, successMessage) => {
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const res = await fetch(`/api/admin/competitions/${FTF_SLUG}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErr(json.error || 'Action failed.');
      } else {
        setMsg(successMessage || 'Action completed successfully.');
        await reloadData();
      }
      return json;
    } catch {
      setErr('Network error executing action.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const toISTIso = (val) => (val ? `${val}:00+05:30` : undefined);
    await postAction(
      {
        action: 'update_settings',
        status: settings.status,
        packagePrice: Number(settings.packagePrice),
        contactEmail: settings.contactEmail,
        rules: settings.rules,
        registrationStartDate: toISTIso(settings.registrationStartDate),
        registrationEndDate: toISTIso(settings.registrationEndDate),
        submissionDeadline: toISTIso(settings.submissionDeadline),
        evaluationStartDate: toISTIso(settings.evaluationStartDate),
        evaluationEndDate: toISTIso(settings.evaluationEndDate),
        resultDate: toISTIso(settings.resultDate),
        certificateDate: toISTIso(settings.certificateDate),
        trophyDispatchDate: toISTIso(settings.trophyDispatchDate),
      },
      'Competition dates, status, and settings saved.'
    );
  };

  const s = data.stats;

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'registrations', label: `Registrations (${s.totalRegistrations})` },
    { id: 'submissions', label: `Submissions (${s.totalSubmissions})` },
    { id: 'payments', label: `Payments (${s.successfulPayments} Paid)` },
    { id: 'judging', label: 'Judging & Awards' },
    { id: 'fulfilment', label: `Certificates & Trophies` },
    { id: 'settings', label: 'Dates & Settings' },
    { id: 'audit', label: 'Audit & Requests' },
  ];

  return (
    <div>
      {msg && <div className={styles.alertSuccess}>{msg}</div>}
      {err && <div className={styles.alertError}>{err}</div>}

      {/* Top Action Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <a href={`/api/admin/competitions/${FTF_SLUG}/export?type=registrations`} className={styles.btnOutlineDark} style={{ padding: '9px 14px' }}>
            <Download size={14} /> Export Registrations CSV
          </a>
          <a href={`/api/admin/competitions/${FTF_SLUG}/export?type=evaluations`} className={styles.btnOutlineDark} style={{ padding: '9px 14px' }}>
            <Download size={14} /> Export Evaluations CSV
          </a>
          <Link href={`/jury/competitions/${FTF_SLUG}`} className={styles.btnOutlineDark} style={{ padding: '9px 14px' }}>
            Open Jury Portal
          </Link>
        </div>
        <button type="button" onClick={() => reloadData()} disabled={busy} className={styles.btnDark} style={{ padding: '9px 16px' }}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`${styles.tabBtn} ${tab === t.id ? styles.tabBtnActive : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className={styles.kpiGrid}>
            <div className={styles.kpiCard}><div className={styles.kpiLabel}>Total Registrations</div><div className={styles.kpiValue}>{s.totalRegistrations}</div></div>
            <div className={styles.kpiCard}><div className={styles.kpiLabel}>Free Registrations</div><div className={styles.kpiValue}>{s.freeRegistrations}</div></div>
            <div className={styles.kpiCard}><div className={styles.kpiLabel}>Paid Registrations</div><div className={styles.kpiValue}>{s.paidRegistrations}</div></div>
            <div className={styles.kpiCard}><div className={styles.kpiLabel}>Total Revenue</div><div className={styles.kpiValue}>₹{s.totalRevenue}</div></div>
            <div className={styles.kpiCard}><div className={styles.kpiLabel}>Photo Submissions</div><div className={styles.kpiValue}>{s.totalSubmissions}</div></div>
            <div className={styles.kpiCard}><div className={styles.kpiLabel}>Pending Payments</div><div className={styles.kpiValue}>{s.pendingPayments}</div></div>
            <div className={styles.kpiCard}><div className={styles.kpiLabel}>Pending Trophies</div><div className={styles.kpiValue}>{s.pendingTrophies}</div></div>
            <div className={styles.kpiCard}><div className={styles.kpiLabel}>Certificates Issued</div><div className={styles.kpiValue}>{s.certificatesIssued}</div></div>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.panel}>
              <h3 className={styles.panelTitle}>Category-Wise Registrations</h3>
              {FTF_CATEGORIES.map((c) => (
                <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #efece4', fontSize: '13.5px' }}>
                  <span>{c.title}</span>
                  <strong>{s.byCategory[c.id] || 0}</strong>
                </div>
              ))}
            </div>
            <div className={styles.panel}>
              <h3 className={styles.panelTitle}>State-Wise Registrations</h3>
              {Object.keys(s.byState).length === 0 ? (
                <p className={styles.panelSub}>No registrations yet.</p>
              ) : (
                Object.entries(s.byState)
                  .sort((a, b) => b[1] - a[1])
                  .map(([st, cnt]) => (
                    <div key={st} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #efece4', fontSize: '13.5px' }}>
                      <span>{st}</span>
                      <strong>{cnt}</strong>
                    </div>
                  ))
              )}
            </div>
          </div>

          {/* Announcements */}
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Publish Announcement</h3>
            <div className={styles.formGrid} style={{ marginTop: '12px' }}>
              <input
                className={styles.input}
                placeholder="Announcement headline"
                value={announcement.title}
                onChange={(e) => setAnnouncement((p) => ({ ...p, title: e.target.value }))}
              />
              <input
                className={styles.input}
                placeholder="Message shown on competition landing page"
                value={announcement.message}
                onChange={(e) => setAnnouncement((p) => ({ ...p, message: e.target.value }))}
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', marginTop: '12px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={styles.btnDark}
                disabled={busy}
                onClick={() => {
                  postAction({ action: 'create_announcement', ...announcement }, 'Announcement published.');
                  setAnnouncement({ title: '', message: '' });
                }}
              >
                Publish Announcement
              </button>
              <button
                type="button"
                className={styles.btnOutlineDark}
                disabled={busy}
                onClick={() =>
                  postAction(
                    { action: 'send_deadline_reminders', onlyMissingSubmissions: true },
                    'Deadline reminder emails triggered for participants without submissions.'
                  )
                }
              >
                <Send size={14} /> Send Deadline Reminders (No Photo Yet)
              </button>
            </div>
            {data.announcements?.length > 0 && (
              <div style={{ marginTop: '18px' }}>
                {data.announcements.map((a) => (
                  <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderTop: '1px solid #efece4', gap: '12px' }}>
                    <div>
                      <strong>{a.title}</strong> — <span style={{ color: '#66635c', fontSize: '13px' }}>{a.message}</span>
                    </div>
                    <button
                      type="button"
                      className={styles.btnOutlineDark}
                      style={{ padding: '4px 10px', fontSize: '11px' }}
                      onClick={() => postAction({ action: 'delete_announcement', announcementId: a.id }, 'Announcement removed.')}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Assign Jury Role */}
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Jury Account Management</h3>
            <p className={styles.panelSub}>Promote an existing UpGradeSkills user account to the JURY role for blind evaluation access.</p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
              <input
                className={styles.input}
                style={{ maxWidth: '340px' }}
                placeholder="judge@example.com"
                value={juryEmail}
                onChange={(e) => setJuryEmail(e.target.value)}
              />
              <button
                type="button"
                className={styles.btnGold}
                disabled={busy}
                onClick={() => {
                  postAction({ action: 'assign_jury_role', email: juryEmail, role: 'JURY' }, 'Jury access granted.');
                  setJuryEmail('');
                }}
              >
                Grant JURY Role
              </button>
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Action</th></tr></thead>
                <tbody>
                  {data.juryUsers.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td>{u.email}</td>
                      <td><span className={styles.pillGold}>{u.role}</span></td>
                      <td>
                        {u.role === 'JURY' && (
                          <button
                            type="button"
                            className={styles.btnOutlineDark}
                            style={{ padding: '4px 10px', fontSize: '11px' }}
                            onClick={() => postAction({ action: 'assign_jury_role', email: u.email, role: 'STUDENT' }, 'Jury access revoked.')}
                          >
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: REGISTRATIONS */}
      {tab === 'registrations' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div className={styles.panel} style={{ padding: '20px' }}>
            <div className={styles.formGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <input
                className={styles.input}
                placeholder="Search name, email, ID, city..."
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              />
              <select className={styles.select} value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}>
                <option value="">All Categories</option>
                {FTF_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <select className={styles.select} value={filters.state} onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}>
                <option value="">All States</option>
                {FTF_INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              <select className={styles.select} value={filters.paymentStatus} onChange={(e) => setFilters((f) => ({ ...f, paymentStatus: e.target.value }))}>
                <option value="">All Payment Statuses</option>
                <option value="NOT_REQUIRED">Free Entry</option>
                <option value="PENDING">Pending</option>
                <option value="PAID">Paid</option>
                <option value="FAILED">Failed</option>
                <option value="REFUNDED">Refunded</option>
              </select>
              <button type="button" className={styles.btnDark} onClick={() => reloadData()}>Apply Filters</button>
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Reg ID</th>
                  <th>Participant</th>
                  <th>Location</th>
                  <th>Category</th>
                  <th>Package / Pay</th>
                  <th>Photos</th>
                  <th>Controls</th>
                </tr>
              </thead>
              <tbody>
                {data.registrations.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '28px' }}>No registrations match these filters.</td></tr>
                ) : (
                  data.registrations.map((r) => (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{r.registrationNumber}</td>
                      <td>
                        <strong>{r.fullName}</strong>
                        <div style={{ fontSize: '12px', color: '#66635c' }}>{r.email}</div>
                        <div style={{ fontSize: '12px', color: '#66635c' }}>{r.phone}</div>
                      </td>
                      <td>{r.city}, {r.state}</td>
                      <td>{FTF_CATEGORY_MAP[r.category]?.shortTitle || r.category}</td>
                      <td>
                        <div style={{ fontSize: '11px', fontWeight: 700 }}>{r.packageType}</div>
                        <span className={`${styles.pill} ${r.paymentStatus === 'PAID' ? styles.pillSuccess : r.paymentStatus === 'FAILED' ? styles.pillDanger : ''}`}>
                          {r.paymentStatus}
                        </span>
                      </td>
                      <td>{r._count?.submissions || 0} / 3</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <button
                            type="button"
                            className={styles.btnOutlineDark}
                            style={{ padding: '4px 8px', fontSize: '10px' }}
                            onClick={() =>
                              postAction(
                                { action: 'toggle_submission_reopen', registrationId: r.id, reopened: !r.submissionReopened },
                                r.submissionReopened ? 'Submission window locked.' : 'Submission window reopened.'
                              )
                            }
                          >
                            {r.submissionReopened ? <><Lock size={11} /> Lock</> : <><Unlock size={11} /> Reopen</>}
                          </button>
                          {r.packageType === 'RECOGNITION_499' && r.paymentStatus === 'PAID' && (
                            <button
                              type="button"
                              className={styles.btnGold}
                              style={{ padding: '4px 8px', fontSize: '10px' }}
                              onClick={() =>
                                postAction(
                                  { action: 'issue_participation_certificate', registrationId: r.id },
                                  `Participation certificate issued for ${r.fullName}.`
                                )
                              }
                            >
                              Issue Cert
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: SUBMISSIONS */}
      {tab === 'submissions' && (
        <div className={styles.categoryGrid}>
          {data.submissions.length === 0 ? (
            <div className={styles.panel}>No photograph submissions yet.</div>
          ) : (
            data.submissions.map((sub) => (
              <div key={sub.id} className={styles.categoryCard}>
                <div className={styles.categoryImgWrap}>
                  <img src={sub.imageUrl} alt={sub.title} className={styles.categoryImg} />
                </div>
                <div className={styles.categoryBody}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className={styles.categoryNum}>{sub.registration.registrationNumber} · {sub.registration.anonymousCode}</span>
                    <span className={`${styles.pill} ${sub.submissionStatus === 'APPROVED' ? styles.pillSuccess : sub.submissionStatus === 'REJECTED' ? styles.pillDanger : styles.pillWarning}`}>
                      {sub.submissionStatus}
                    </span>
                  </div>
                  <h3 className={styles.categoryTitle} style={{ fontSize: '20px' }}>{sub.title}</h3>
                  <div style={{ fontSize: '12.5px', color: '#66635c' }}>
                    By <strong>{sub.registration.fullName}</strong> ({sub.registration.city}) · {sub.cameraDetails} · AI: {sub.aiDisclosure}
                  </div>
                  <div style={{ fontSize: '12px', color: '#8b6d2e', fontWeight: 700 }}>
                    Avg Score: {sub.averageScore !== null ? `${sub.averageScore} / 100 (${sub.judgingCount} judge)` : 'Unscored'}
                  </div>
                  <input
                    className={styles.input}
                    style={{ padding: '8px 10px', fontSize: '12px' }}
                    placeholder="Rejection reason (required if rejecting)"
                    value={rejectReasons[sub.id] ?? sub.rejectionReason ?? ''}
                    onChange={(e) => setRejectReasons((p) => ({ ...p, [sub.id]: e.target.value }))}
                  />
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className={styles.btnDark}
                      style={{ padding: '8px 12px', fontSize: '11px' }}
                      disabled={busy}
                      onClick={() => postAction({ action: 'review_submission', submissionId: sub.id, decision: 'APPROVED' }, 'Submission approved.')}
                    >
                      <Check size={13} /> Approve
                    </button>
                    <button
                      type="button"
                      className={styles.btnOutlineDark}
                      style={{ padding: '8px 12px', fontSize: '11px', borderColor: '#991b1b', color: '#991b1b' }}
                      disabled={busy}
                      onClick={() =>
                        postAction(
                          { action: 'review_submission', submissionId: sub.id, decision: 'REJECTED', reason: rejectReasons[sub.id] || '' },
                          'Submission rejected and participant notified.'
                        )
                      }
                    >
                      <X size={13} /> Reject
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: PAYMENTS */}
      {tab === 'payments' && (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Receipt</th><th>Participant</th><th>Order ID</th><th>Payment ID</th><th>Amount</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {data.payments.length === 0 ? (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: '28px' }}>No payment records yet.</td></tr>
              ) : (
                data.payments.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.receiptNumber}</strong></td>
                    <td>{p.registration.fullName}<div style={{ fontSize: '11.5px', color: '#66635c' }}>{p.registration.registrationNumber}</div></td>
                    <td style={{ fontFamily: 'monospace', fontSize: '11.5px' }}>{p.razorpayOrderId}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: '11.5px' }}>{p.razorpayPaymentId || '—'}</td>
                    <td>₹{p.amount}</td>
                    <td>
                      <span className={`${styles.pill} ${p.paymentStatus === 'PAID' ? styles.pillSuccess : p.paymentStatus === 'FAILED' ? styles.pillDanger : styles.pillWarning}`}>
                        {p.paymentStatus}
                      </span>
                    </td>
                    <td>
                      {p.paymentStatus !== 'PAID' && p.paymentStatus !== 'REFUNDED' && (
                        <button
                          type="button"
                          className={styles.btnOutlineDark}
                          style={{ padding: '4px 10px', fontSize: '10px' }}
                          onClick={() => postAction({ action: 'verify_payment', paymentId: p.id }, 'Payment synced with Razorpay.')}
                        >
                          Sync Verify
                        </button>
                      )}
                      {p.paymentStatus === 'PAID' && (
                        <button
                          type="button"
                          className={styles.btnOutlineDark}
                          style={{ padding: '4px 10px', fontSize: '10px', borderColor: '#991b1b', color: '#991b1b' }}
                          onClick={() => {
                            if (confirm(`Refund ₹${p.amount} to ${p.registration.fullName}?`)) {
                              postAction({ action: 'refund_payment', paymentId: p.id, reason: 'Admin refund' }, 'Refund processed.');
                            }
                          }}
                        >
                          Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: JUDGING & AWARDS */}
      {tab === 'judging' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className={styles.panel} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '14px' }}>
            <div>
              <h3 className={styles.panelTitle}>Results Publication Workflow</h3>
              <p className={styles.panelSub} style={{ marginBottom: 0 }}>
                Status: <strong>{data.competition.resultsPublished ? 'PUBLISHED LIVE' : 'CONFIDENTIAL / DRAFT'}</strong> ·
                Free and Paid participants are ranked strictly by jury score.
              </p>
            </div>
            <button
              type="button"
              className={data.competition.resultsPublished ? styles.btnOutlineDark : styles.btnGold}
              disabled={busy}
              onClick={() => {
                const nextState = !data.competition.resultsPublished;
                if (confirm(nextState ? 'Publish winners publicly and email awardees?' : 'Unpublish results?')) {
                  postAction({ action: 'publish_results', publish: nextState }, nextState ? 'Results published!' : 'Results hidden.');
                }
              }}
            >
              <Award size={15} /> {data.competition.resultsPublished ? 'Unpublish Results' : 'Approve & Publish Results'}
            </button>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th>Rank</th><th>Participant</th><th>Category</th><th>Pkg</th><th>Best Score</th><th>Tie-Break</th><th>Assign Position (1–10)</th></tr>
              </thead>
              <tbody>
                {data.leaderboard.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '28px' }}>No scored entries yet.</td></tr>
                ) : (
                  data.leaderboard.map((row) => (
                    <tr key={row.registrationId}>
                      <td><strong>#{row.rank}</strong> {row.isTied && <span className={styles.pillWarning}>TIE</span>}</td>
                      <td><strong>{row.fullName}</strong><div style={{ fontSize: '11.5px', color: '#66635c' }}>{row.registrationNumber} · {row.city}</div></td>
                      <td>{FTF_CATEGORY_MAP[row.category]?.shortTitle || row.category}</td>
                      <td><span className={styles.pill}>{row.packageType === 'FREE' ? 'FREE' : 'PAID PKG'}</span></td>
                      <td><strong>{row.bestScore !== null ? `${row.bestScore} / 100` : 'Unscored'}</strong></td>
                      <td style={{ fontSize: '11.5px', color: '#66635c' }}>Creat: {row.avgCreativity} · Story: {row.avgStorytelling}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                          <select
                            className={styles.select}
                            style={{ width: '130px', padding: '5px 8px', fontSize: '12px' }}
                            defaultValue={row.currentAward?.position || ''}
                            onChange={(e) => {
                              const pos = Number(e.target.value);
                              if (pos >= 1 && pos <= 10) {
                                postAction(
                                  {
                                    action: 'assign_award',
                                    registrationId: row.registrationId,
                                    submissionId: row.bestSubmission?.id || null,
                                    position: pos,
                                  },
                                  `Assigned position #${pos} to ${row.fullName} (+ certificate & trophy order if Top 3).`
                                );
                              }
                            }}
                          >
                            <option value="">— None —</option>
                            <option value="1">1st Champion</option>
                            <option value="2">2nd Runner-Up</option>
                            <option value="3">3rd Runner-Up</option>
                            {[4, 5, 6, 7, 8, 9, 10].map((n) => (
                              <option key={n} value={n}>Finalist #{n}</option>
                            ))}
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: CERTIFICATES & TROPHIES */}
      {tab === 'fulfilment' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className={styles.panel} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <div>
              <h3 className={styles.panelTitle}>Certificates ({s.certificatesIssued} Issued)</h3>
              <p className={styles.panelSub} style={{ marginBottom: 0 }}>
                Participation certificates are generated exclusively for verified ₹499 package participants. Winner &amp; Merit certificates are generated automatically when awards are assigned.
              </p>
            </div>
            <button
              type="button"
              className={styles.btnGold}
              disabled={busy}
              onClick={() =>
                postAction(
                  { action: 'bulk_issue_participation_certificates' },
                  'Issued missing participation certificates for all verified paid participants.'
                )
              }
            >
              Bulk Issue Paid Participation Certs
            </button>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th>Trophy Order</th><th>Recipient &amp; Address</th><th>Type</th><th>Status</th><th>Courier / Tracking</th><th>Save</th></tr></thead>
              <tbody>
                {data.trophyOrders.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: '28px' }}>No trophy orders yet.</td></tr>
                ) : (
                  data.trophyOrders.map((t) => {
                    const edit = trophyEdits[t.id] || {
                      orderStatus: t.orderStatus,
                      courierCompany: t.courierCompany || '',
                      trackingNumber: t.trackingNumber || '',
                    };
                    return (
                      <tr key={t.id}>
                        <td><strong>{t.participantName}</strong><div style={{ fontSize: '11px', color: '#66635c' }}>{t.registration.registrationNumber}</div></td>
                        <td style={{ fontSize: '12px', maxWidth: '240px' }}>
                          {t.deliveryAddress ? `${t.deliveryAddress}, ${t.city}, ${t.state} - ${t.postalCode}` : <span style={{ color: '#991b1b' }}>Address Pending</span>}
                        </td>
                        <td><span className={styles.pillGold}>{t.trophyType === 'WINNER_SPECIAL' ? 'WINNER' : 'PAID PKG'}</span></td>
                        <td>
                          <select
                            className={styles.select}
                            style={{ padding: '5px 8px', fontSize: '11.5px', minWidth: '150px' }}
                            value={edit.orderStatus}
                            onChange={(e) => setTrophyEdits((p) => ({ ...p, [t.id]: { ...edit, orderStatus: e.target.value } }))}
                          >
                            {FTF_TROPHY_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                          </select>
                        </td>
                        <td>
                          <input
                            className={styles.input}
                            style={{ padding: '5px 8px', fontSize: '11.5px', marginBottom: '4px' }}
                            placeholder="Courier (e.g. Delhivery)"
                            value={edit.courierCompany}
                            onChange={(e) => setTrophyEdits((p) => ({ ...p, [t.id]: { ...edit, courierCompany: e.target.value } }))}
                          />
                          <input
                            className={styles.input}
                            style={{ padding: '5px 8px', fontSize: '11.5px' }}
                            placeholder="Tracking #"
                            value={edit.trackingNumber}
                            onChange={(e) => setTrophyEdits((p) => ({ ...p, [t.id]: { ...edit, trackingNumber: e.target.value } }))}
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className={styles.btnDark}
                            style={{ padding: '7px 12px', fontSize: '11px' }}
                            disabled={busy}
                            onClick={() => postAction({ action: 'update_trophy_order', trophyOrderId: t.id, ...edit }, 'Trophy order updated.')}
                          >
                            Save
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: SETTINGS & DATES */}
      {tab === 'settings' && (
        <form onSubmit={handleSaveSettings} className={styles.panel}>
          <h3 className={styles.panelTitle}>Event Configuration &amp; Dates (Asia/Kolkata IST)</h3>
          <p className={styles.panelSub}>Changing dates here immediately updates the entire website and deadline enforcement.</p>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label className={styles.label}>Competition Status</label>
              <select className={styles.select} value={settings.status} onChange={(e) => setSettings((p) => ({ ...p, status: e.target.value }))}>
                <option value="REGISTRATIONS_OPEN">REGISTRATIONS_OPEN</option>
                <option value="REGISTRATIONS_CLOSED">REGISTRATIONS_CLOSED</option>
                <option value="EVALUATION">EVALUATION</option>
                <option value="RESULT">RESULT</option>
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Recognition Package Price (INR)</label>
              <input type="number" className={styles.input} value={settings.packagePrice} onChange={(e) => setSettings((p) => ({ ...p, packagePrice: e.target.value }))} />
            </div>
            {[
              ['registrationStartDate', 'Registration Opens (IST)'],
              ['registrationEndDate', 'Registration Closes (IST)'],
              ['submissionDeadline', 'Submission Deadline (IST)'],
              ['evaluationStartDate', 'Jury Evaluation Start (IST)'],
              ['evaluationEndDate', 'Jury Evaluation End (IST)'],
              ['resultDate', 'Winner Announcement (IST)'],
              ['certificateDate', 'Certificate Distribution (IST)'],
              ['trophyDispatchDate', 'Trophy Dispatch Begins (IST)'],
            ].map(([key, label]) => (
              <div key={key} className={styles.field}>
                <label className={styles.label}>{label}</label>
                <input type="datetime-local" className={styles.input} value={settings[key]} onChange={(e) => setSettings((p) => ({ ...p, [key]: e.target.value }))} />
              </div>
            ))}
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.label}>Organiser Contact Email</label>
              <input className={styles.input} value={settings.contactEmail} onChange={(e) => setSettings((p) => ({ ...p, contactEmail: e.target.value }))} />
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.label}>Competition Rules (one rule per line)</label>
              <textarea className={styles.textarea} style={{ minHeight: '160px' }} value={settings.rules} onChange={(e) => setSettings((p) => ({ ...p, rules: e.target.value }))} />
            </div>
          </div>
          <button type="submit" disabled={busy} className={styles.btnGold} style={{ marginTop: '20px' }}>
            Save Event Settings
          </button>
        </form>
      )}

      {/* TAB: AUDIT & REQUESTS */}
      {tab === 'audit' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Privacy &amp; Data Removal Requests</h3>
            <div className={styles.tableWrap} style={{ marginTop: '12px' }}>
              <table className={styles.table}>
                <thead><tr><th>Participant</th><th>Type</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {data.dataRequests.length === 0 ? (
                    <tr><td colSpan={5} style={{ textAlign: 'center', padding: '20px' }}>No requests submitted.</td></tr>
                  ) : (
                    data.dataRequests.map((req) => (
                      <tr key={req.id}>
                        <td>{req.registration.fullName}<div style={{ fontSize: '11px', color: '#66635c' }}>{req.registration.registrationNumber}</div></td>
                        <td>{req.requestType}</td>
                        <td>{req.reason}</td>
                        <td><span className={styles.pill}>{req.status}</span></td>
                        <td>
                          <button
                            type="button"
                            className={styles.btnOutlineDark}
                            style={{ padding: '4px 10px', fontSize: '10px' }}
                            onClick={() => postAction({ action: 'resolve_data_request', requestId: req.id, status: 'COMPLETED', adminNote: 'Reviewed by admin' }, 'Marked complete.')}
                          >
                            Complete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Competition Audit Trail (Recent 100)</h3>
            <div className={styles.tableWrap} style={{ marginTop: '12px' }}>
              <table className={styles.table}>
                <thead><tr><th>Time (IST)</th><th>Action</th><th>Actor</th><th>Details</th></tr></thead>
                <tbody>
                  {data.auditLogs.length === 0 ? (
                    <tr><td colSpan={4} style={{ textAlign: 'center', padding: '20px' }}>No audit logs recorded yet.</td></tr>
                  ) : (
                    data.auditLogs.map((l) => (
                      <tr key={l.id}>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '11.5px' }}>{formatISTDate(l.timestamp, true)}</td>
                        <td><strong>{l.action}</strong></td>
                        <td style={{ fontSize: '12px' }}>{l.userEmail || 'system'}</td>
                        <td style={{ fontSize: '11.5px', fontFamily: 'monospace', maxWidth: '380px', wordBreak: 'break-all' }}>{l.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
