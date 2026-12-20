'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Trash2, UploadCloud, Edit3 } from 'lucide-react';
import {
  FTF_AI_DISCLOSURE_OPTIONS,
  FTF_ALLOWED_MIME_TYPES,
  FTF_CATEGORY_MAP,
  FTF_MAX_FILE_BYTES,
  FTF_SLUG,
  formatISTDate,
} from '@/lib/ftf/constants';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

export default function SubmitClient({
  initialSubmissions,
  category,
  maxSubmissions,
  canEdit,
  deadline,
  submissionReopened,
}) {
  const router = useRouter();
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    title: '',
    description: '',
    cameraDetails: '',
    aiDisclosure: 'MINOR_RETOUCH',
    aiDisclosureNote: '',
    originalityConfirmed: false,
  });

  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [success, setSuccess] = useState('');

  const remainingSlots = Math.max(0, maxSubmissions - submissions.length);
  const categoryTitle = FTF_CATEGORY_MAP[category]?.title || category;

  const resetForm = () => {
    setFile(null);
    setPreviewUrl('');
    setEditingId(null);
    setForm({
      title: '',
      description: '',
      cameraDetails: '',
      aiDisclosure: 'MINOR_RETOUCH',
      aiDisclosureNote: '',
      originalityConfirmed: false,
    });
    setFieldErrors({});
  };

  const handleFileChange = (e) => {
    setError('');
    const chosen = e.target.files?.[0];
    if (!chosen) return;
    if (!FTF_ALLOWED_MIME_TYPES.includes(chosen.type)) {
      setError('Unsupported file format. Please upload JPG, JPEG, or PNG only.');
      e.target.value = '';
      return;
    }
    if (chosen.size > FTF_MAX_FILE_BYTES) {
      setError('File exceeds the maximum allowed size of 15 MB per photograph.');
      e.target.value = '';
      return;
    }
    setFile(chosen);
    setPreviewUrl(URL.createObjectURL(chosen));
  };

  const refreshSubmissions = async () => {
    const res = await fetch(`/api/competitions/${FTF_SLUG}/submissions`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setSubmissions(data.submissions || []);
    }
    router.refresh();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setFieldErrors({});

    if (editingId) {
      setBusy(true);
      try {
        const res = await fetch(`/api/competitions/${FTF_SLUG}/submissions`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ submissionId: editingId, ...form }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Could not update photograph details.');
          if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        } else {
          setSuccess('Submission updated successfully.');
          resetForm();
          await refreshSubmissions();
        }
      } catch {
        setError('Network error while updating submission.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!file) {
      setError('Please select a JPG, JPEG, or PNG photograph (max 15 MB).');
      return;
    }

    setBusy(true);
    try {
      // Step 1: Request short-lived signed Cloudinary upload parameters
      setProgressText('Preparing secure cloud upload...');
      const signRes = await fetch(`/api/competitions/${FTF_SLUG}/submissions/sign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        }),
      });
      const signData = await signRes.json();
      if (!signRes.ok) {
        setError(signData.error || 'Could not prepare secure upload.');
        setBusy(false);
        setProgressText('');
        return;
      }

      // Step 2: Upload directly to Cloudinary (avoids serverless body limits up to 15 MB)
      setProgressText('Uploading high-resolution image...');
      const u = signData.upload;
      const cloudForm = new FormData();
      cloudForm.append('file', file);
      cloudForm.append('api_key', u.apiKey);
      cloudForm.append('timestamp', String(u.timestamp));
      cloudForm.append('folder', u.folder);
      cloudForm.append('public_id', u.publicId);
      cloudForm.append('allowed_formats', u.allowedFormats);
      cloudForm.append('signature', u.signature);

      const cloudRes = await fetch(u.uploadUrl, { method: 'POST', body: cloudForm });
      const cloudJson = await cloudRes.json();
      if (!cloudRes.ok || !cloudJson.public_id) {
        setError(cloudJson?.error?.message || 'Image upload to cloud storage failed.');
        setBusy(false);
        setProgressText('');
        return;
      }

      // Step 3: Verify stored image server-side & save metadata in PostgreSQL
      setProgressText('Verifying file integrity & saving entry...');
      const saveRes = await fetch(`/api/competitions/${FTF_SLUG}/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          imageStorageKey: cloudJson.public_id,
          originalFilename: file.name,
        }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        setError(saveData.error || 'Failed to save submission metadata.');
        if (saveData.fieldErrors) setFieldErrors(saveData.fieldErrors);
      } else {
        setSuccess(`Photograph "${saveData.submission.title}" submitted (${saveData.totalCount}/${maxSubmissions}).`);
        resetForm();
        await refreshSubmissions();
      }
    } catch {
      setError('Upload failed due to a network or server error.');
    } finally {
      setBusy(false);
      setProgressText('');
    }
  };

  const handleDelete = async (id, title) => {
    if (!confirm(`Delete "${title}"? This frees up one submission slot.`)) return;
    setError('');
    setSuccess('');
    try {
      const res = await fetch(`/api/competitions/${FTF_SLUG}/submissions?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not delete submission.');
      } else {
        setSuccess('Submission removed.');
        await refreshSubmissions();
      }
    } catch {
      setError('Network error deleting submission.');
    }
  };

  const startEdit = (sub) => {
    setEditingId(sub.id);
    setFile(null);
    setPreviewUrl(sub.imageUrl);
    setForm({
      title: sub.title,
      description: sub.description,
      cameraDetails: sub.cameraDetails,
      aiDisclosure: sub.aiDisclosure,
      aiDisclosureNote: sub.aiDisclosureNote || '',
      originalityConfirmed: Boolean(sub.originalityConfirmed),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {error && <div className={styles.alertError}>{error}</div>}
      {success && <div className={styles.alertSuccess}>{success}</div>}

      {!canEdit && (
        <div className={styles.alertGold}>
          <Lock size={15} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
          Submissions are locked because the deadline ({formatISTDate(deadline, true)}) has passed. Contact the
          organiser if you believe an extension applies.
        </div>
      )}

      {canEdit && (remainingSlots > 0 || editingId) && (
        <form onSubmit={handleSubmit} className={styles.panel}>
          <span className={styles.kicker}>
            {editingId ? 'Edit Submission Details' : `Upload Entry (${submissions.length}/${maxSubmissions} Used)`}
          </span>
          <h2 className={styles.panelTitle}>{categoryTitle}</h2>
          <p className={styles.panelSub}>
            Accepted formats: JPG, JPEG, PNG · Max 15 MB per image
            {submissionReopened ? ' · Reopened by Admin' : ''}
          </p>

          <div className={styles.formGrid}>
            {!editingId && (
              <div className={`${styles.field} ${styles.fieldFull}`}>
                <label className={styles.label} htmlFor="ftf-file">Photograph File *</label>
                <label
                  htmlFor="ftf-file"
                  style={{
                    border: '1px dashed #c5a059',
                    padding: '28px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    background: '#faf9f5',
                    display: 'block',
                  }}
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Selected preview"
                      style={{ maxHeight: '260px', maxWidth: '100%', objectFit: 'contain', margin: '0 auto 10px' }}
                    />
                  ) : (
                    <UploadCloud size={32} color="#8b6d2e" style={{ marginBottom: '8px' }} />
                  )}
                  <div style={{ fontSize: '13.5px', fontWeight: 600 }}>
                    {file ? `${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)` : 'Click to select JPG, JPEG, or PNG (max 15 MB)'}
                  </div>
                </label>
                <input
                  id="ftf-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </div>
            )}

            <div className={styles.field}>
              <label className={styles.label} htmlFor="ftf-sub-title">Photograph Title *</label>
              <input
                id="ftf-sub-title"
                className={styles.input}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
              {fieldErrors.title && <span className={styles.fieldError}>{fieldErrors.title}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="ftf-camera">Camera / Mobile Device Used *</label>
              <input
                id="ftf-camera"
                className={styles.input}
                placeholder="e.g. Sony A7 IV + 85mm f/1.4 or iPhone 15 Pro"
                value={form.cameraDetails}
                onChange={(e) => setForm((p) => ({ ...p, cameraDetails: e.target.value }))}
                required
              />
              {fieldErrors.cameraDetails && <span className={styles.fieldError}>{fieldErrors.cameraDetails}</span>}
            </div>

            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.label} htmlFor="ftf-sub-desc">Concept &amp; Description *</label>
              <textarea
                id="ftf-sub-desc"
                className={styles.textarea}
                placeholder="Describe the story, styling inspiration, lighting approach, and creative intent..."
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                required
              />
              {fieldErrors.description && <span className={styles.fieldError}>{fieldErrors.description}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="ftf-ai">AI Editing / Generation Disclosure *</label>
              <select
                id="ftf-ai"
                className={styles.select}
                value={form.aiDisclosure}
                onChange={(e) => setForm((p) => ({ ...p, aiDisclosure: e.target.value }))}
              >
                {FTF_AI_DISCLOSURE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              {fieldErrors.aiDisclosure && <span className={styles.fieldError}>{fieldErrors.aiDisclosure}</span>}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="ftf-ai-note">
                Editing / AI Details {['AI_ASSISTED', 'AI_GENERATED'].includes(form.aiDisclosure) ? '*' : '(Optional)'}
              </label>
              <input
                id="ftf-ai-note"
                className={styles.input}
                placeholder="e.g. Lightroom colour grade only, or generative dust removal"
                value={form.aiDisclosureNote}
                onChange={(e) => setForm((p) => ({ ...p, aiDisclosureNote: e.target.value }))}
              />
              {fieldErrors.aiDisclosureNote && <span className={styles.fieldError}>{fieldErrors.aiDisclosureNote}</span>}
            </div>

            <div className={styles.fieldFull}>
              <label className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={form.originalityConfirmed}
                  onChange={(e) => setForm((p) => ({ ...p, originalityConfirmed: e.target.checked }))}
                />
                <span>
                  I declare that this photograph is my original work, captured by me, contains no watermarks or
                  plagiarised content, and my AI disclosure above is accurate. *
                </span>
              </label>
              {fieldErrors.originalityConfirmed && (
                <span className={styles.fieldError}>{fieldErrors.originalityConfirmed}</span>
              )}
            </div>
          </div>

          <div style={{ marginTop: '22px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            <button type="submit" disabled={busy} className={styles.btnGold}>
              {busy ? progressText || 'Saving...' : editingId ? 'Save Changes' : 'Submit Photograph'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className={styles.btnOutlineDark}>
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      )}

      {/* Existing Submissions Gallery */}
      <div className={styles.panel}>
        <span className={styles.kicker}>Your Portfolio Entries</span>
        <h2 className={styles.panelTitle}>
          Uploaded Photographs ({submissions.length} / {maxSubmissions})
        </h2>
        {submissions.length === 0 ? (
          <p className={styles.panelSub} style={{ marginBottom: 0 }}>
            No photographs submitted yet. Upload up to {maxSubmissions} images before {formatISTDate(deadline, true)}.
          </p>
        ) : (
          <div className={styles.categoryGrid} style={{ marginTop: '18px' }}>
            {submissions.map((sub) => (
              <article key={sub.id} className={styles.categoryCard}>
                <div className={styles.categoryImgWrap}>
                  <img src={sub.imageUrl} alt={sub.title} className={styles.categoryImg} />
                </div>
                <div className={styles.categoryBody}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span className={styles.categoryNum}>
                      {(sub.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB · {sub.mimeType.replace('image/', '').toUpperCase()}
                    </span>
                    <span
                      className={`${styles.pill} ${
                        sub.submissionStatus === 'APPROVED'
                          ? styles.pillSuccess
                          : sub.submissionStatus === 'REJECTED'
                          ? styles.pillDanger
                          : styles.pillWarning
                      }`}
                    >
                      {sub.submissionStatus}
                    </span>
                  </div>
                  <h3 className={styles.categoryTitle} style={{ fontSize: '21px' }}>{sub.title}</h3>
                  <p className={styles.categoryDesc}>{sub.description}</p>
                  <div style={{ fontSize: '12px', color: '#66635c' }}>
                    <strong>Device:</strong> {sub.cameraDetails} · <strong>AI Disclosure:</strong> {sub.aiDisclosure}
                  </div>
                  {sub.submissionStatus === 'REJECTED' && sub.rejectionReason && (
                    <div className={styles.alertError} style={{ margin: '8px 0 0', padding: '10px 12px', fontSize: '12.5px' }}>
                      <strong>Rejection Reason:</strong> {sub.rejectionReason}
                    </div>
                  )}
                  {canEdit && (
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                      <button
                        type="button"
                        onClick={() => startEdit(sub)}
                        className={styles.btnOutlineDark}
                        style={{ padding: '8px 14px', fontSize: '11px' }}
                      >
                        <Edit3 size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(sub.id, sub.title)}
                        className={styles.btnOutlineDark}
                        style={{ padding: '8px 14px', fontSize: '11px', borderColor: '#991b1b', color: '#991b1b' }}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        <div style={{ marginTop: '24px' }}>
          <Link href={`/dashboard/competitions/${FTF_SLUG}`} className={styles.btnOutlineDark}>
            ← Back to Participant Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
