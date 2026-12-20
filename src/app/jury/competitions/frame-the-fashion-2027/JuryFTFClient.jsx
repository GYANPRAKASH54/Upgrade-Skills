'use client';

import { useState } from 'react';
import { CheckCircle2, EyeOff, Save } from 'lucide-react';
import { FTF_CATEGORIES, FTF_CATEGORY_MAP, FTF_JUDGING_CRITERIA, FTF_SLUG } from '@/lib/ftf/constants';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

export default function JuryFTFClient({ initialSubmissions, resultsPublished }) {
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [activeId, setActiveId] = useState(initialSubmissions[0]?.id || null);
  const [scores, setScores] = useState(() => {
    const first = initialSubmissions[0]?.myScore;
    return {
      creativityScore: first?.creativityScore ?? '',
      compositionScore: first?.compositionScore ?? '',
      lightingScore: first?.lightingScore ?? '',
      stylingScore: first?.stylingScore ?? '',
      storytellingScore: first?.storytellingScore ?? '',
      comments: first?.comments ?? '',
      tieBreakNote: first?.tieBreakNote ?? '',
    };
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const filtered = categoryFilter ? submissions.filter((s) => s.category === categoryFilter) : submissions;
  const active = submissions.find((s) => s.id === activeId) || filtered[0] || null;

  const selectSubmission = (sub) => {
    setActiveId(sub.id);
    setMsg('');
    setErr('');
    setScores({
      creativityScore: sub.myScore?.creativityScore ?? '',
      compositionScore: sub.myScore?.compositionScore ?? '',
      lightingScore: sub.myScore?.lightingScore ?? '',
      stylingScore: sub.myScore?.stylingScore ?? '',
      storytellingScore: sub.myScore?.storytellingScore ?? '',
      comments: sub.myScore?.comments ?? '',
      tieBreakNote: sub.myScore?.tieBreakNote ?? '',
    });
  };

  const liveTotal = FTF_JUDGING_CRITERIA.reduce((sum, c) => {
    const n = Number(scores[c.key]);
    return sum + (Number.isFinite(n) && n >= 0 ? n : 0);
  }, 0);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!active) return;
    setSaving(true);
    setMsg('');
    setErr('');
    try {
      const res = await fetch(`/api/jury/competitions/${FTF_SLUG}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: active.id, ...scores }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Could not save score.');
      } else {
        setMsg(`Evaluation saved for ${active.anonymousCode} — Total: ${data.score.totalScore} / 100.`);
        setSubmissions((prev) =>
          prev.map((s) => (s.id === active.id ? { ...s, myScore: data.score } : s))
        );
      }
    } catch {
      setErr('Network error saving evaluation.');
    } finally {
      setSaving(false);
    }
  };

  const scoredCount = submissions.filter((s) => s.myScore !== null).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div className={styles.alertGold} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 0 }}>
        <EyeOff size={18} color="#8b6d2e" />
        <span>
          <strong>Blind Evaluation Mode Active:</strong> Participant names, emails, phones, colleges, Instagram handles,
          and payment/package status are intentionally hidden to ensure completely impartial judging.
        </span>
      </div>

      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Eligible Submissions</div>
          <div className={styles.kpiValue}>{submissions.length}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Evaluated by You</div>
          <div className={styles.kpiValue}>
            {scoredCount} / {submissions.length}
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Category Filter</div>
          <select
            className={styles.select}
            style={{ marginTop: '6px' }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {FTF_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className={styles.panel}>No eligible submissions available in this category yet.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 320px) 1fr', gap: '24px', alignItems: 'start' }}>
          {/* Queue List */}
          <div className={styles.panel} style={{ padding: '14px', maxHeight: '78vh', overflowY: 'auto' }}>
            <div className={styles.label} style={{ padding: '6px 8px 12px' }}>Entries ({filtered.length})</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {filtered.map((s) => {
                const isSelected = active?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectSubmission(s)}
                    style={{
                      display: 'flex',
                      gap: '10px',
                      alignItems: 'center',
                      textAlign: 'left',
                      width: '100%',
                      padding: '10px',
                      border: isSelected ? '1px solid #c5a059' : '1px solid #e4e0d5',
                      background: isSelected ? '#0a0a0b' : '#fff',
                      color: isSelected ? '#fff' : '#141416',
                      cursor: 'pointer',
                    }}
                  >
                    <img
                      src={s.imageUrl}
                      alt={s.title}
                      style={{ width: '52px', height: '52px', objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: '11px', color: isSelected ? '#e5d2a3' : '#8b6d2e', fontWeight: 700 }}>
                        {s.anonymousCode}
                      </div>
                      <div style={{ fontSize: '12.5px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.title}
                      </div>
                      <div style={{ fontSize: '11px', color: isSelected ? 'rgba(255,255,255,0.68)' : '#66635c' }}>
                        {s.myScore ? `Scored: ${s.myScore.totalScore}/100` : 'Pending review'}
                      </div>
                    </div>
                    {s.myScore && <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0 }} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Evaluation Panel */}
          {active && (
            <div className={styles.panel}>
              {msg && <div className={styles.alertSuccess}>{msg}</div>}
              {err && <div className={styles.alertError}>{err}</div>}

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                <div>
                  <span className={styles.kicker} style={{ margin: 0 }}>
                    {active.anonymousCode} · {FTF_CATEGORY_MAP[active.category]?.title || active.category}
                  </span>
                  <h2 className={styles.panelTitle}>{active.title}</h2>
                </div>
                <span className={styles.pillGold}>Total: {liveTotal.toFixed(2)} / 100</span>
              </div>

              <div style={{ background: '#0a0a0b', textAlign: 'center', marginBottom: '18px', border: '1px solid #e4e0d5' }}>
                <img
                  src={active.imageUrl}
                  alt={active.title}
                  style={{ maxHeight: '520px', maxWidth: '100%', objectFit: 'contain', display: 'block', margin: '0 auto' }}
                />
              </div>

              <p style={{ fontSize: '14px', lineHeight: 1.65, marginBottom: '12px' }}>{active.description}</p>
              <div style={{ fontSize: '12.5px', color: '#66635c', marginBottom: '22px', paddingBottom: '16px', borderBottom: '1px solid #e4e0d5' }}>
                <strong>Device:</strong> {active.cameraDetails} &nbsp;|&nbsp;{' '}
                <strong>AI Disclosure:</strong> {active.aiDisclosure}
                {active.aiDisclosureNote ? ` (${active.aiDisclosureNote})` : ''}
              </div>

              <form onSubmit={handleSave}>
                <div className={styles.formGrid}>
                  {FTF_JUDGING_CRITERIA.map((c) => (
                    <div key={c.key} className={styles.field}>
                      <label className={styles.label}>
                        {c.label} (0–{c.max})
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={c.max}
                        required
                        className={styles.input}
                        value={scores[c.key]}
                        onChange={(e) => setScores((p) => ({ ...p, [c.key]: e.target.value }))}
                        disabled={resultsPublished}
                      />
                    </div>
                  ))}
                  <div className={`${styles.field} ${styles.fieldFull}`}>
                    <label className={styles.label}>Jury Comments</label>
                    <textarea
                      className={styles.textarea}
                      value={scores.comments}
                      onChange={(e) => setScores((p) => ({ ...p, comments: e.target.value }))}
                      placeholder="Constructive evaluation notes (visible to admins only)."
                      disabled={resultsPublished}
                    />
                  </div>
                  <div className={`${styles.field} ${styles.fieldFull}`}>
                    <label className={styles.label}>Tie-Break Note (Optional)</label>
                    <input
                      className={styles.input}
                      value={scores.tieBreakNote}
                      onChange={(e) => setScores((p) => ({ ...p, tieBreakNote: e.target.value }))}
                      placeholder="Optional note if recommending for tie-break review"
                      disabled={resultsPublished}
                    />
                  </div>
                </div>
                {!resultsPublished && (
                  <button type="submit" disabled={saving} className={styles.btnGold} style={{ marginTop: '20px' }}>
                    <Save size={15} /> {saving ? 'Saving...' : active.myScore ? 'Update Evaluation' : 'Save Evaluation'}
                  </button>
                )}
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
