'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  Package,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  FTF_CATEGORY_MAP,
  FTF_INDIAN_STATES,
  FTF_SLUG,
  formatISTDate,
} from '@/lib/ftf/constants';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function DashboardClient({ initialRegistration, competition, phase }) {
  const router = useRouter();
  const [reg, setReg] = useState(initialRegistration);
  const [refundAccepted, setRefundAccepted] = useState(Boolean(initialRegistration?.refundPolicyAccepted));
  const [paying, setPaying] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [profileForm, setProfileForm] = useState({
    fullName: reg.fullName || '',
    phone: reg.phone || '',
    college: reg.college || '',
    city: reg.city || '',
    state: reg.state || 'Maharashtra',
    instagramHandle: reg.instagramHandle || '',
    deliveryAddress: reg.deliveryAddress || '',
    deliveryPostalCode: reg.deliveryPostalCode || '',
    photoPublicationConsent: Boolean(reg.photoPublicationConsent),
    marketingConsent: Boolean(reg.marketingConsent),
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [dataReq, setDataReq] = useState({ requestType: 'PHOTO_REMOVAL', reason: '' });
  const [sendingReq, setSendingReq] = useState(false);

  const needsDeliveryAddress =
    reg.paymentStatus === 'PAID' ||
    reg.trophyOrders?.length > 0 ||
    reg.awards?.some((a) => a.position <= 3);

  const refreshRegistration = async () => {
    const res = await fetch(`/api/competitions/${FTF_SLUG}/register`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data.registration) setReg(data.registration);
    }
    router.refresh();
  };

  const handleRazorpayCheckout = async () => {
    setErrorMsg('');
    setStatusMsg('');
    if (!refundAccepted) {
      setErrorMsg('Please accept the cancellation and refund terms before proceeding to checkout.');
      return;
    }

    setPaying(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setErrorMsg('Could not load Razorpay Checkout. Please check your internet connection.');
        setPaying(false);
        return;
      }

      const orderRes = await fetch(`/api/competitions/${FTF_SLUG}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_order', refundPolicyAccepted: true }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        setErrorMsg(orderData.error || 'Could not initiate payment order.');
        setPaying(false);
        return;
      }

      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'UpGradeSkills — Frame the Fashion 2027',
        description: `Optional Certificate + Trophy Package (${reg.registrationNumber})`,
        order_id: orderData.orderId,
        prefill: orderData.prefill,
        theme: { color: '#0a0a0b' },
        handler: async (response) => {
          try {
            const verifyRes = await fetch(`/api/competitions/${FTF_SLUG}/payments`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'verify',
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              setStatusMsg('Payment verified! Your Recognition Package is now active.');
            } else {
              setErrorMsg(verifyData.error || 'Payment verification pending server confirmation.');
            }
            await refreshRegistration();
          } catch {
            setErrorMsg('Verification request interrupted. Refresh in a moment to check payment status.');
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: async () => {
            await fetch(`/api/competitions/${FTF_SLUG}/payments`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'mark_failed',
                razorpay_order_id: orderData.orderId,
                reason: 'Checkout dismissed before completion',
              }),
            }).catch(() => {});
            await refreshRegistration();
            setPaying(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (failResp) => {
        await fetch(`/api/competitions/${FTF_SLUG}/payments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'mark_failed',
            razorpay_order_id: orderData.orderId,
            reason: failResp.error?.description || 'Payment failed',
          }),
        }).catch(() => {});
        setErrorMsg(
          `Payment failed: ${failResp.error?.description || 'Transaction unsuccessful'}. Your registration remains active.`
        );
        await refreshRegistration();
        setPaying(false);
      });
      rzp.open();
    } catch {
      setErrorMsg('Unable to open payment checkout.');
      setPaying(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch(`/api/competitions/${FTF_SLUG}/register`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profileForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not update profile.');
      } else {
        setStatusMsg('Profile details updated successfully.');
        await refreshRegistration();
      }
    } catch {
      setErrorMsg('Network error updating profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDataRequest = async (e) => {
    e.preventDefault();
    setSendingReq(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch(`/api/competitions/${FTF_SLUG}/data-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dataReq),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Request could not be submitted.');
      } else {
        setStatusMsg('Your privacy/removal request has been logged for administrator review.');
        setDataReq({ requestType: 'PHOTO_REMOVAL', reason: '' });
        await refreshRegistration();
      }
    } catch {
      setErrorMsg('Network error submitting request.');
    } finally {
      setSendingReq(false);
    }
  };

  const submissionCount = reg.submissions?.length || 0;
  const approvedCount = reg.submissions?.filter((s) => s.submissionStatus === 'APPROVED').length || 0;
  const categoryTitle = FTF_CATEGORY_MAP[reg.category]?.title || reg.category;
  const latestAward = reg.awards?.[0] || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {statusMsg && <div className={styles.alertSuccess}>{statusMsg}</div>}
      {errorMsg && <div className={styles.alertError}>{errorMsg}</div>}

      {/* Top KPI Cards */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Registration ID</div>
          <div className={styles.kpiValue} style={{ fontSize: '18px' }}>{reg.registrationNumber}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Competition Status</div>
          <div className={styles.kpiValue} style={{ fontSize: '18px' }}>{phase.phaseLabel}</div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Photographs Submitted</div>
          <div className={styles.kpiValue}>
            {submissionCount} / {competition.maxSubmissions}
          </div>
        </div>
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Payment Status</div>
          <div style={{ marginTop: '6px' }}>
            <span
              className={`${styles.pill} ${
                reg.paymentStatus === 'PAID'
                  ? styles.pillSuccess
                  : reg.paymentStatus === 'FAILED'
                  ? styles.pillDanger
                  : reg.paymentStatus === 'PENDING'
                  ? styles.pillWarning
                  : ''
              }`}
            >
              {reg.paymentStatus === 'NOT_REQUIRED' ? 'FREE ENTRY' : reg.paymentStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Entry Overview & Submission CTA */}
      <div className={styles.panel}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
          <div>
            <span className={styles.kicker} style={{ marginBottom: '4px' }}>Your Competition Entry</span>
            <h2 className={styles.panelTitle}>{categoryTitle}</h2>
            <p className={styles.panelSub} style={{ marginBottom: 0 }}>
              Submission Deadline: <strong>{formatISTDate(competition.submissionDeadline, true)}</strong>
              {reg.submissionReopened && ' · Reopened by Administrator'}
              {' · '}Approved: {approvedCount}
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <Link href={`/dashboard/competitions/${FTF_SLUG}/submit`} className={styles.btnGold}>
              <Camera size={15} /> {submissionCount === 0 ? 'Upload Photographs' : 'Manage Submissions'}
            </Link>
            <Link href={`/competitions/${FTF_SLUG}/results`} className={styles.btnOutlineDark}>
              Results Page
            </Link>
          </div>
        </div>
      </div>

      {/* Official Result Status */}
      {latestAward && (
        <div className={styles.packageCardHighlight} style={{ padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Award size={28} color="#c5a059" />
            <div>
              <div className={styles.kickerLight} style={{ marginBottom: '4px' }}>Official Award</div>
              <h3 className={styles.panelTitle} style={{ color: '#fff', margin: 0 }}>{latestAward.awardTitle}</h3>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.75)', margin: '6px 0 0' }}>
                Congratulations! Your official award certificate and recognition are unlocked below.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Optional Recognition Package Upgrade / Payment Status */}
      <div className={styles.panel}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
          <div style={{ flex: 1, minWidth: '260px' }}>
            <span className={styles.kicker}>Participation Package</span>
            <h2 className={styles.panelTitle}>
              {reg.paymentStatus === 'PAID'
                ? 'Certificate + Trophy Package Active'
                : `Optional ₹${competition.packagePrice} Certificate + Trophy Package`}
            </h2>
            {reg.paymentStatus === 'PAID' ? (
              <p className={styles.panelSub} style={{ marginBottom: 0 }}>
                <CheckCircle2 size={15} color="#166534" style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                Thank you! Receipt: <strong>{reg.payments?.[0]?.receiptNumber || 'Verified'}</strong>. Please keep
                your Indian delivery address updated below for trophy dispatch.
              </p>
            ) : (
              <>
                <p className={styles.panelSub}>
                  Includes a personalised QR-verifiable participation certificate (PDF) and 1 physical commemorative
                  trophy delivered within India ({competition.packageTaxIncluded ? 'inclusive of applicable taxes' : 'taxes shown before payment'}).
                  <br />
                  <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: '4px', color: '#8b6d2e' }} />
                  <strong>Optional only:</strong> Payment never influences judging or award eligibility.
                </p>
                <label className={styles.checkboxRow} style={{ marginBottom: '16px' }}>
                  <input
                    type="checkbox"
                    checked={refundAccepted}
                    onChange={(e) => setRefundAccepted(e.target.checked)}
                  />
                  <span>
                    I acknowledge the{' '}
                    <Link href={`/competitions/${FTF_SLUG}/rules#refund`} target="_blank" style={{ color: '#8b6d2e', fontWeight: 600 }}>
                      Cancellation &amp; Refund Policy
                    </Link>{' '}
                    before checkout.
                  </span>
                </label>
                <button
                  type="button"
                  onClick={handleRazorpayCheckout}
                  disabled={paying}
                  className={styles.btnDark}
                >
                  <Package size={15} />
                  {paying ? 'Opening Secure Checkout...' : `Pay ₹${competition.packagePrice} with Razorpay`}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Payment History */}
        {reg.payments?.length > 0 && (
          <div style={{ marginTop: '22px' }}>
            <div className={styles.label} style={{ marginBottom: '10px' }}>Payment Receipts &amp; Attempts</div>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Order ID</th>
                    <th>Payment ID</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reg.payments.map((p) => (
                    <tr key={p.id}>
                      <td>{p.receiptNumber}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>{p.razorpayOrderId}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>{p.razorpayPaymentId || '—'}</td>
                      <td>₹{p.amount}</td>
                      <td>
                        <span
                          className={`${styles.pill} ${
                            p.paymentStatus === 'PAID'
                              ? styles.pillSuccess
                              : p.paymentStatus === 'FAILED'
                              ? styles.pillDanger
                              : styles.pillWarning
                          }`}
                        >
                          {p.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Certificates */}
      <div className={styles.panel}>
        <span className={styles.kicker}>Credentials</span>
        <h2 className={styles.panelTitle}>Digital Certificates</h2>
        {reg.certificates?.length === 0 ? (
          <p className={styles.panelSub} style={{ marginBottom: 0 }}>
            {reg.paymentStatus === 'PAID'
              ? `Your personalised participation certificate will appear here once issued (scheduled: ${formatISTDate(competition.certificateDate)}).`
              : 'Participation certificates are included in the optional ₹499 package. Top 3 Winners & Top 10 Finalists receive award certificates free regardless of package.'}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
            {reg.certificates.map((cert) => (
              <div
                key={cert.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '16px',
                  border: '1px solid #e4e0d5',
                  background: '#faf9f5',
                }}
              >
                <div>
                  <strong style={{ display: 'block', fontSize: '15px' }}>{cert.awardLabel || cert.certificateType}</strong>
                  <span style={{ fontSize: '12px', color: '#66635c' }}>
                    ID: {cert.certificateNumber} · Issued {formatISTDate(cert.issuedAt)}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <a href={cert.pdfUrl} className={styles.btnDark} style={{ padding: '10px 16px' }}>
                    <Download size={14} /> Download PDF
                  </a>
                  <Link
                    href={`/verify-certificate/${cert.certificateNumber}`}
                    className={styles.btnOutlineDark}
                    style={{ padding: '10px 16px' }}
                  >
                    <ExternalLink size={14} /> Verify
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Trophy Order Tracking */}
      {reg.trophyOrders?.length > 0 && (
        <div className={styles.panel}>
          <span className={styles.kicker}>Fulfilment</span>
          <h2 className={styles.panelTitle}>Trophy Order Status</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '12px' }}>
            {reg.trophyOrders.map((order) => (
              <div
                key={order.id}
                style={{
                  padding: '18px',
                  border: '1px solid #e4e0d5',
                  background: '#faf9f5',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '10px', marginBottom: '10px' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <Truck size={16} color="#8b6d2e" />
                    {order.trophyType === 'WINNER_SPECIAL'
                      ? 'Special Winner Recognition Trophy'
                      : 'Commemorative Participation Trophy'}
                  </strong>
                  <span className={`${styles.pill} ${order.orderStatus === 'DELIVERED' ? styles.pillSuccess : styles.pillGold}`}>
                    {order.orderStatus.replace(/_/g, ' ')}
                  </span>
                </div>
                <div style={{ fontSize: '13px', color: '#66635c', lineHeight: 1.7 }}>
                  Personalisation: <strong>{order.personalizationText || order.participantName}</strong>
                  <br />
                  {order.deliveryAddress ? (
                    <>
                      Address: {order.deliveryAddress}, {order.city}, {order.state} – {order.postalCode}
                    </>
                  ) : (
                    <span style={{ color: '#991b1b', fontWeight: 600 }}>
                      Please add your Indian delivery address in the profile form below.
                    </span>
                  )}
                  {(order.courierCompany || order.trackingNumber) && (
                    <>
                      <br />
                      Courier: <strong>{order.courierCompany || 'Assigned'}</strong> · Tracking:{' '}
                      <strong>{order.trackingNumber || 'Pending'}</strong>
                    </>
                  )}
                  {order.dispatchDate && (
                    <>
                      <br />
                      Dispatched: {formatISTDate(order.dispatchDate)}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Profile & Delivery Address Form */}
      <form onSubmit={handleSaveProfile} className={styles.panel}>
        <span className={styles.kicker}>Profile</span>
        <h2 className={styles.panelTitle}>
          {needsDeliveryAddress ? 'Permitted Profile & Trophy Delivery Details' : 'Update Profile Details'}
        </h2>
        <p className={styles.panelSub}>
          Email and Category are locked after registration. Update contact details, consents, or shipping address below.
        </p>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label className={styles.label}>Full Name (used on certificate)</label>
            <input
              className={styles.input}
              value={profileForm.fullName}
              onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Mobile Number</label>
            <input
              className={styles.input}
              value={profileForm.phone}
              onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>College / Organisation</label>
            <input
              className={styles.input}
              value={profileForm.college}
              onChange={(e) => setProfileForm((p) => ({ ...p, college: e.target.value }))}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Instagram Handle</label>
            <input
              className={styles.input}
              value={profileForm.instagramHandle}
              onChange={(e) => setProfileForm((p) => ({ ...p, instagramHandle: e.target.value }))}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>City</label>
            <input
              className={styles.input}
              value={profileForm.city}
              onChange={(e) => setProfileForm((p) => ({ ...p, city: e.target.value }))}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>State</label>
            <select
              className={styles.select}
              value={profileForm.state}
              onChange={(e) => setProfileForm((p) => ({ ...p, state: e.target.value }))}
            >
              {FTF_INDIAN_STATES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {needsDeliveryAddress && (
            <>
              <div className={`${styles.field} ${styles.fieldFull}`}>
                <label className={styles.label}>Indian Delivery Street Address (for Trophy Shipping)</label>
                <textarea
                  className={styles.textarea}
                  style={{ minHeight: '72px' }}
                  placeholder="House/Flat No., Street, Landmark, Area"
                  value={profileForm.deliveryAddress}
                  onChange={(e) => setProfileForm((p) => ({ ...p, deliveryAddress: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>6-Digit PIN Code</label>
                <input
                  className={styles.input}
                  maxLength={6}
                  placeholder="e.g. 400001"
                  value={profileForm.deliveryPostalCode}
                  onChange={(e) => setProfileForm((p) => ({ ...p, deliveryPostalCode: e.target.value }))}
                />
              </div>
            </>
          )}

          <div className={styles.fieldFull} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={profileForm.photoPublicationConsent}
                onChange={(e) => setProfileForm((p) => ({ ...p, photoPublicationConsent: e.target.checked }))}
              />
              <span>Allow UpGradeSkills to display my photographs with credit in official galleries.</span>
            </label>
            <label className={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={profileForm.marketingConsent}
                onChange={(e) => setProfileForm((p) => ({ ...p, marketingConsent: e.target.checked }))}
              />
              <span>Receive updates about future competitions and workshops.</span>
            </label>
          </div>
        </div>
        <button type="submit" disabled={savingProfile} className={styles.btnDark} style={{ marginTop: '20px' }}>
          {savingProfile ? 'Saving...' : 'Save Profile Changes'}
        </button>
      </form>

      {/* Privacy / Data & Photo Removal Requests */}
      <form onSubmit={handleDataRequest} className={styles.panel}>
        <span className={styles.kicker}>Privacy &amp; Control</span>
        <h2 className={styles.panelTitle}>Data or Photograph Removal Request</h2>
        <p className={styles.panelSub}>
          Request removal of personal data or submitted photographs, subject to applicable competition-record and legal requirements.
        </p>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label className={styles.label}>Request Type</label>
            <select
              className={styles.select}
              value={dataReq.requestType}
              onChange={(e) => setDataReq((d) => ({ ...d, requestType: e.target.value }))}
            >
              <option value="PHOTO_REMOVAL">Remove Photograph(s)</option>
              <option value="DATA_REMOVAL">Remove Personal Data</option>
              <option value="WITHDRAW_ENTRY">Withdraw Entry</option>
            </select>
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Reason / Details</label>
            <input
              className={styles.input}
              placeholder="Briefly describe your request"
              value={dataReq.reason}
              onChange={(e) => setDataReq((d) => ({ ...d, reason: e.target.value }))}
              required
            />
          </div>
        </div>
        <button type="submit" disabled={sendingReq} className={styles.btnOutlineDark} style={{ marginTop: '16px' }}>
          {sendingReq ? 'Submitting...' : 'Submit Request'}
        </button>

        {reg.dataRequests?.length > 0 && (
          <div style={{ marginTop: '18px', fontSize: '12.5px', color: '#66635c' }}>
            {reg.dataRequests.map((r) => (
              <div key={r.id} style={{ paddingTop: '8px', borderTop: '1px solid #efece4' }}>
                <strong>{r.requestType}</strong> — {r.status} ({formatISTDate(r.createdAt)})
                {r.adminNote ? ` · Note: ${r.adminNote}` : ''}
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
