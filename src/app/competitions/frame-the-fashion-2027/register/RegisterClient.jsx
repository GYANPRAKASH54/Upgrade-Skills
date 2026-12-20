'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import {
  FTF_CATEGORIES,
  FTF_INDIAN_STATES,
  FTF_SLUG,
  formatISTDate,
} from '@/lib/ftf/constants';
import styles from '../Editorial.module.css';

function computeAge(dobStr) {
  if (!dobStr) return null;
  const dob = new Date(`${dobStr}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

export default function RegisterClient({
  isAuthenticated,
  user,
  existingRegistration,
  phase,
  competition,
  defaultPackage = 'FREE',
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    phone: '',
    dateOfBirth: '',
    college: '',
    city: '',
    state: 'Maharashtra',
    category: 'FASHION_EDITORIAL',
    instagramHandle: '',
    packageType: defaultPackage === 'RECOGNITION_499' ? 'RECOGNITION_499' : 'FREE',
    parentGuardianName: '',
    parentGuardianPhone: '',
    parentGuardianEmail: '',
    parentalConsentAccepted: false,
    termsAccepted: false,
    privacyConsent: false,
    marketingConsent: false,
    photoPublicationConsent: false,
    refundPolicyAccepted: false,
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [createdReg, setCreatedReg] = useState(null);

  const age = useMemo(() => computeAge(form.dateOfBirth), [form.dateOfBirth]);
  const isMinor = age !== null && age >= competition.minAge && age < 18;
  const isTooYoung = age !== null && age < competition.minAge;

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  if (existingRegistration) {
    return (
      <div className={styles.panel}>
        <CheckCircle2 size={36} color="#166534" style={{ marginBottom: '12px' }} />
        <h2 className={styles.panelTitle}>You Are Already Registered</h2>
        <p className={styles.panelSub}>
          Duplicate registrations are prevented for the same participant and event.
        </p>
        <div className={styles.alertGold}>
          <strong>Registration ID:</strong> {existingRegistration.registrationNumber}
          <br />
          <strong>Package:</strong>{' '}
          {existingRegistration.packageType === 'RECOGNITION_499'
            ? `Certificate + Trophy Package (₹${competition.packagePrice})`
            : 'Free Participation (₹0)'}
          <br />
          <strong>Payment Status:</strong> {existingRegistration.paymentStatus}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          <Link href={`/dashboard/competitions/${FTF_SLUG}`} className={styles.btnDark}>
            Open Participant Dashboard <ArrowRight size={15} />
          </Link>
          <Link href={`/dashboard/competitions/${FTF_SLUG}/submit`} className={styles.btnGold}>
            Upload Photographs
          </Link>
        </div>
      </div>
    );
  }

  if (createdReg) {
    const isPaidSelection = createdReg.packageType === 'RECOGNITION_499';
    return (
      <div className={styles.panel}>
        <CheckCircle2 size={40} color="#166534" style={{ marginBottom: '12px' }} />
        <h2 className={styles.panelTitle}>Registration Confirmed</h2>
        <p className={styles.panelSub}>
          A confirmation email with your Registration ID has been sent to {createdReg.email}.
        </p>
        <div className={styles.alertGold} style={{ fontSize: '15px' }}>
          <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.16em', color: '#8b6d2e' }}>
            Unique Registration ID
          </div>
          <div style={{ fontFamily: 'var(--ftf-serif)', fontSize: '30px', fontWeight: 600, marginTop: '4px' }}>
            {createdReg.registrationNumber}
          </div>
        </div>
        {isPaidSelection && (
          <div className={styles.alertGold}>
            <strong>Optional Recognition Package Pending:</strong> Complete your secure ₹{competition.packagePrice}{' '}
            Razorpay checkout from your participant dashboard whenever you are ready. Your competition entry and award
            eligibility are already active.
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          <Link href={`/dashboard/competitions/${FTF_SLUG}`} className={styles.btnDark}>
            {isPaidSelection ? 'Go to Dashboard & Complete Payment' : 'Open Participant Dashboard'}{' '}
            <ArrowRight size={15} />
          </Link>
          <Link href={`/dashboard/competitions/${FTF_SLUG}/submit`} className={styles.btnGold}>
            Submit Photographs Now
          </Link>
        </div>
      </div>
    );
  }

  if (!phase.registrationOpen) {
    return (
      <div className={styles.panel}>
        <Lock size={34} color="#8b6d2e" style={{ marginBottom: '12px' }} />
        <h2 className={styles.panelTitle}>
          {phase.isBeforeReg ? 'Registrations Open Soon' : 'Registrations Are Closed'}
        </h2>
        <p className={styles.panelSub}>
          {phase.isBeforeReg
            ? `Registration opens on ${formatISTDate(competition.registrationStartDate, true)}.`
            : `Registration closed on ${formatISTDate(competition.registrationEndDate, true)}.`}
        </p>
        <Link href={`/competitions/${FTF_SLUG}`} className={styles.btnOutlineDark}>
          Back to Competition Page
        </Link>
      </div>
    );
  }

  if (!isAuthenticated) {
    const callbackUrl = encodeURIComponent(
      `/competitions/${FTF_SLUG}/register${defaultPackage === 'RECOGNITION_499' ? '?package=RECOGNITION_499' : ''}`
    );
    return (
      <div className={styles.panel}>
        <h2 className={styles.panelTitle}>Sign In to Register</h2>
        <p className={styles.panelSub}>
          Use your UpGradeSkills account (or create one free in 30 seconds) so your Registration ID, submissions,
          certificates, and trophy orders stay securely linked to you.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          <Link href={`/auth/signin?callbackUrl=${callbackUrl}`} className={styles.btnDark}>
            Log In to Continue <ArrowRight size={15} />
          </Link>
          <Link href={`/auth/signup?callbackUrl=${callbackUrl}`} className={styles.btnGold}>
            Create Free Account
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const res = await fetch(`/api/competitions/${FTF_SLUG}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration could not be completed.');
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }
      setCreatedReg(data.registration);
      router.refresh();
    } catch {
      setError('Network error while submitting registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={styles.panel} noValidate>
      <h2 className={styles.panelTitle}>Participant Registration</h2>
      <p className={styles.panelSub}>
        Complete all mandatory fields. Participants aged 16–17 must provide parent/guardian consent.
      </p>

      {error && <div className={styles.alertError}>{error}</div>}

      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="ftf-fullName">Full Name *</label>
          <input
            id="ftf-fullName"
            className={styles.input}
            value={form.fullName}
            onChange={(e) => update('fullName', e.target.value)}
            required
          />
          {fieldErrors.fullName && <span className={styles.fieldError}>{fieldErrors.fullName}</span>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ftf-email">Email Address *</label>
          <input
            id="ftf-email"
            type="email"
            className={styles.input}
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            required
          />
          {fieldErrors.email && <span className={styles.fieldError}>{fieldErrors.email}</span>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ftf-phone">Mobile Number (India) *</label>
          <input
            id="ftf-phone"
            type="tel"
            placeholder="10-digit mobile number"
            className={styles.input}
            value={form.phone}
            onChange={(e) => update('phone', e.target.value)}
            required
          />
          {fieldErrors.phone && <span className={styles.fieldError}>{fieldErrors.phone}</span>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ftf-dob">Date of Birth *</label>
          <input
            id="ftf-dob"
            type="date"
            className={styles.input}
            value={form.dateOfBirth}
            onChange={(e) => update('dateOfBirth', e.target.value)}
            required
          />
          {isTooYoung && (
            <span className={styles.fieldError}>
              Participants must be at least {competition.minAge} years old.
            </span>
          )}
          {fieldErrors.dateOfBirth && <span className={styles.fieldError}>{fieldErrors.dateOfBirth}</span>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ftf-college">College / Organisation (Optional)</label>
          <input
            id="ftf-college"
            className={styles.input}
            placeholder="e.g. NIFT Delhi, Independent"
            value={form.college}
            onChange={(e) => update('college', e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ftf-ig">Instagram Profile (Optional)</label>
          <input
            id="ftf-ig"
            className={styles.input}
            placeholder="@yourhandle"
            value={form.instagramHandle}
            onChange={(e) => update('instagramHandle', e.target.value)}
          />
          {fieldErrors.instagramHandle && (
            <span className={styles.fieldError}>{fieldErrors.instagramHandle}</span>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ftf-city">City *</label>
          <input
            id="ftf-city"
            className={styles.input}
            value={form.city}
            onChange={(e) => update('city', e.target.value)}
            required
          />
          {fieldErrors.city && <span className={styles.fieldError}>{fieldErrors.city}</span>}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ftf-state">State / Union Territory *</label>
          <select
            id="ftf-state"
            className={styles.select}
            value={form.state}
            onChange={(e) => update('state', e.target.value)}
            required
          >
            {FTF_INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          {fieldErrors.state && <span className={styles.fieldError}>{fieldErrors.state}</span>}
        </div>

        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label className={styles.label} htmlFor="ftf-category">Photography Category (Select One) *</label>
          <select
            id="ftf-category"
            className={styles.select}
            value={form.category}
            onChange={(e) => update('category', e.target.value)}
            required
          >
            {FTF_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          {fieldErrors.category && <span className={styles.fieldError}>{fieldErrors.category}</span>}
        </div>

        {/* Minor Parental Consent Section */}
        {isMinor && (
          <div className={`${styles.fieldFull} ${styles.alertGold}`} style={{ marginBottom: 0 }}>
            <strong style={{ display: 'block', marginBottom: '12px' }}>
              Parent / Guardian Consent Required (Participant Aged {age})
            </strong>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="ftf-pg-name">Parent / Guardian Name *</label>
                <input
                  id="ftf-pg-name"
                  className={styles.input}
                  value={form.parentGuardianName}
                  onChange={(e) => update('parentGuardianName', e.target.value)}
                />
                {fieldErrors.parentGuardianName && (
                  <span className={styles.fieldError}>{fieldErrors.parentGuardianName}</span>
                )}
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="ftf-pg-phone">Parent / Guardian Mobile *</label>
                <input
                  id="ftf-pg-phone"
                  className={styles.input}
                  value={form.parentGuardianPhone}
                  onChange={(e) => update('parentGuardianPhone', e.target.value)}
                />
                {fieldErrors.parentGuardianPhone && (
                  <span className={styles.fieldError}>{fieldErrors.parentGuardianPhone}</span>
                )}
              </div>
              <div className={`${styles.field} ${styles.fieldFull}`}>
                <label className={styles.label} htmlFor="ftf-pg-email">Parent / Guardian Email (Optional)</label>
                <input
                  id="ftf-pg-email"
                  type="email"
                  className={styles.input}
                  value={form.parentGuardianEmail}
                  onChange={(e) => update('parentGuardianEmail', e.target.value)}
                />
              </div>
              <div className={styles.fieldFull}>
                <label className={styles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={form.parentalConsentAccepted}
                    onChange={(e) => update('parentalConsentAccepted', e.target.checked)}
                  />
                  <span>
                    I confirm that my parent/legal guardian has reviewed the rules and grants permission for me to
                    participate in Frame the Fashion 2027.
                  </span>
                </label>
                {fieldErrors.parentalConsentAccepted && (
                  <span className={styles.fieldError}>{fieldErrors.parentalConsentAccepted}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Participation Package Selector */}
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label className={styles.label}>Participation Package *</label>
          <div className={styles.formGrid}>
            <label
              style={{
                border: form.packageType === 'FREE' ? '2px solid #0a0a0b' : '1px solid #cfc9ba',
                padding: '18px',
                cursor: 'pointer',
                background: form.packageType === 'FREE' ? '#faf9f5' : '#fff',
              }}
            >
              <input
                type="radio"
                name="packageType"
                value="FREE"
                checked={form.packageType === 'FREE'}
                onChange={() => update('packageType', 'FREE')}
                style={{ marginRight: '8px' }}
              />
              <strong>Free Participation — ₹0</strong>
              <div style={{ fontSize: '12.5px', color: '#66635c', marginTop: '6px' }}>
                Full competition entry, up to 3 submissions, and equal eligibility for Top 3 &amp; Top 10 awards.
              </div>
            </label>

            <label
              style={{
                border: form.packageType === 'RECOGNITION_499' ? '2px solid #c5a059' : '1px solid #cfc9ba',
                padding: '18px',
                cursor: 'pointer',
                background: form.packageType === 'RECOGNITION_499' ? '#0a0a0b' : '#fff',
                color: form.packageType === 'RECOGNITION_499' ? '#fff' : '#141416',
              }}
            >
              <input
                type="radio"
                name="packageType"
                value="RECOGNITION_499"
                checked={form.packageType === 'RECOGNITION_499'}
                onChange={() => update('packageType', 'RECOGNITION_499')}
                style={{ marginRight: '8px' }}
              />
              <strong>Certificate + Trophy Package — ₹{competition.packagePrice}</strong>
              <div
                style={{
                  fontSize: '12.5px',
                  color: form.packageType === 'RECOGNITION_499' ? 'rgba(255,255,255,0.75)' : '#66635c',
                  marginTop: '6px',
                }}
              >
                Optional keepsake add-on ({competition.packageTaxIncluded ? 'inclusive of applicable taxes' : 'taxes extra'}):
                digital participation certificate + physical trophy delivered in India. Payment happens on the next
                step via Razorpay.
              </div>
            </label>
          </div>
          <p style={{ fontSize: '12px', color: '#66635c', marginTop: '6px' }}>
            <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: '4px', color: '#8b6d2e' }} />
            Payment never influences judging, finalist selection, or winners.
          </p>
        </div>

        {/* Separate Legal Consents */}
        <div className={`${styles.fieldFull}`} style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: '8px', borderTop: '1px solid #e4e0d5' }}>
          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={form.termsAccepted}
              onChange={(e) => update('termsAccepted', e.target.checked)}
            />
            <span>
              I accept the{' '}
              <Link href={`/competitions/${FTF_SLUG}/rules`} target="_blank" style={{ color: '#8b6d2e', fontWeight: 600 }}>
                Terms &amp; Conditions and Competition Rules
              </Link>
              . *
            </span>
          </label>
          {fieldErrors.termsAccepted && <span className={styles.fieldError}>{fieldErrors.termsAccepted}</span>}

          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={form.privacyConsent}
              onChange={(e) => update('privacyConsent', e.target.checked)}
            />
            <span>
              I consent to UpGradeSkills processing my registration details in accordance with the{' '}
              <Link href={`/competitions/${FTF_SLUG}/rules#privacy`} target="_blank" style={{ color: '#8b6d2e', fontWeight: 600 }}>
                Privacy Policy
              </Link>
              . *
            </span>
          </label>
          {fieldErrors.privacyConsent && <span className={styles.fieldError}>{fieldErrors.privacyConsent}</span>}

          {form.packageType === 'RECOGNITION_499' && (
            <>
              <label className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={form.refundPolicyAccepted}
                  onChange={(e) => update('refundPolicyAccepted', e.target.checked)}
                />
                <span>
                  I acknowledge the{' '}
                  <Link href={`/competitions/${FTF_SLUG}/rules#refund`} target="_blank" style={{ color: '#8b6d2e', fontWeight: 600 }}>
                    Cancellation &amp; Refund Policy
                  </Link>{' '}
                  for the ₹{competition.packagePrice} Recognition Package (refunds permitted for duplicate payments or
                  before trophy production begins). *
                </span>
              </label>
              {fieldErrors.refundPolicyAccepted && (
                <span className={styles.fieldError}>{fieldErrors.refundPolicyAccepted}</span>
              )}
            </>
          )}

          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={form.photoPublicationConsent}
              onChange={(e) => update('photoPublicationConsent', e.target.checked)}
            />
            <span>
              (Optional) I permit UpGradeSkills to display my submitted photographs with credit in official competition
              galleries and winner showcases. I retain full copyright.
            </span>
          </label>

          <label className={styles.checkboxRow}>
            <input
              type="checkbox"
              checked={form.marketingConsent}
              onChange={(e) => update('marketingConsent', e.target.checked)}
            />
            <span>
              (Optional) Send me updates about future UpGradeSkills photography competitions and creative workshops.
            </span>
          </label>
        </div>
      </div>

      <div style={{ marginTop: '28px', display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
        <button type="submit" disabled={submitting || isTooYoung} className={styles.btnGold}>
          {submitting
            ? 'Completing Registration...'
            : form.packageType === 'RECOGNITION_499'
            ? 'Register & Proceed to Dashboard'
            : 'Complete Free Registration'}
          <ArrowRight size={15} />
        </button>
        <Link href={`/competitions/${FTF_SLUG}`} className={styles.btnOutlineDark}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
