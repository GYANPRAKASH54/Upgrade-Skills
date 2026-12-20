import { prisma } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { FTF_CATEGORY_MAP, FTF_ORGANIZER, FTF_SLUG, FTF_TITLE, formatISTDate } from './constants';
import { getBaseUrl } from './service';

function escapeHtml(input) {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function buildEditorialEmailHtml({ preheader, badge, headline, bodyHtml, ctaLabel, ctaUrl }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(headline)} — ${FTF_TITLE}</title>
</head>
<body style="margin:0;padding:24px;background-color:#0b0b0c;font-family:Georgia,'Times New Roman',serif;color:#18181b;">
  <div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(preheader || headline)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #d4af37;">
    <tr>
      <td style="background:#0a0a0b;padding:34px 32px;text-align:center;border-bottom:2px solid #c5a059;">
        <div style="font-family:Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:3px;text-transform:uppercase;color:#c5a059;margin-bottom:10px;">
          ${FTF_ORGANIZER.toUpperCase()} PRESENTS
        </div>
        <div style="font-size:28px;letter-spacing:2px;color:#ffffff;font-weight:normal;">
          FRAME THE FASHION <span style="color:#c5a059;">2027</span>
        </div>
        <div style="margin-top:14px;">
          <span style="display:inline-block;padding:4px 12px;border:1px solid #c5a059;color:#e5d2a3;font-family:Helvetica,Arial,sans-serif;font-size:10px;letter-spacing:2px;text-transform:uppercase;">
            ${escapeHtml(badge)}
          </span>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:36px 34px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.7;color:#27272a;">
        <h1 style="font-family:Georgia,serif;font-size:22px;font-weight:normal;color:#0a0a0b;margin:0 0 16px 0;">
          ${escapeHtml(headline)}
        </h1>
        ${bodyHtml}
        ${
          ctaLabel && ctaUrl
            ? `<p style="text-align:center;margin:28px 0 8px 0;">
                <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;padding:13px 28px;background:#0a0a0b;color:#e5d2a3;text-decoration:none;font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:bold;border:1px solid #c5a059;">
                  ${escapeHtml(ctaLabel)}
                </a>
              </p>`
            : ''
        }
      </td>
    </tr>
    <tr>
      <td style="background:#f6f5f2;padding:20px 32px;text-align:center;border-top:1px solid #e4e4e7;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#71717a;line-height:1.6;">
        Organised by <strong>${FTF_ORGANIZER}</strong> · National Online Fashion Photography Competition<br />
        Questions? Email <a href="mailto:competitions@upgradeskills.co.in" style="color:#8b6d2e;text-decoration:none;">competitions@upgradeskills.co.in</a><br />
        © 2026–2027 ${FTF_ORGANIZER}. All rights reserved.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Dispatches a deduplicated competition notification and logs delivery status.
 */
async function sendLoggedNotification({
  competitionId,
  registrationId,
  recipientEmail,
  notificationType,
  subject,
  html,
  text,
  dedupeKey,
}) {
  if (dedupeKey) {
    const already = await prisma.competitionNotificationLog.findUnique({
      where: { dedupeKey },
    });
    if (already) {
      return { skipped: true, reason: 'duplicate', log: already };
    }
  }

  let sendResult;
  try {
    sendResult = await sendEmail({ to: recipientEmail, subject, html, text });
  } catch (err) {
    sendResult = { success: false, error: err.message };
  }

  const status = sendResult.success ? 'SENT' : sendResult.simulated ? 'SIMULATED' : 'FAILED';

  const log = await prisma.competitionNotificationLog.create({
    data: {
      competitionId,
      registrationId: registrationId || null,
      recipientEmail,
      notificationType,
      subject,
      dedupeKey: dedupeKey || null,
      status,
      providerMessageId: sendResult.id || null,
      errorMessage: sendResult.error || null,
    },
  });

  return { skipped: false, status, log };
}

export async function sendRegistrationConfirmationEmail({ registration, competition }) {
  const baseUrl = getBaseUrl();
  const dashboardUrl = `${baseUrl}/dashboard/competitions/${FTF_SLUG}`;
  const categoryTitle = FTF_CATEGORY_MAP[registration.category]?.title || registration.category;
  const isPaidPkg = registration.packageType === 'RECOGNITION_499';

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>Welcome to <strong>${FTF_TITLE}</strong>. Your registration has been recorded successfully. Keep your unique Registration ID safe for all submissions and enquiries.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#faf9f6;border:1px solid #e5d2a3;margin:18px 0;font-size:13px;">
      <tr><td style="color:#71717a;">Registration ID</td><td style="font-weight:bold;color:#0a0a0b;">${escapeHtml(registration.registrationNumber)}</td></tr>
      <tr><td style="color:#71717a;">Category</td><td style="font-weight:bold;color:#0a0a0b;">${escapeHtml(categoryTitle)}</td></tr>
      <tr><td style="color:#71717a;">Package Selected</td><td style="font-weight:bold;color:#0a0a0b;">${isPaidPkg ? 'Certificate + Trophy Package (₹499)' : 'Free Participation (₹0)'}</td></tr>
      <tr><td style="color:#71717a;">Submission Deadline</td><td style="font-weight:bold;color:#0a0a0b;">${escapeHtml(formatISTDate(competition.submissionDeadline, true))}</td></tr>
    </table>
    <p><strong>Fair Judging Promise:</strong> Every participant — Free or Paid — has an identical opportunity to become a Top 10 Finalist or Top 3 Winner. Blind jury evaluation ensures complete impartiality.</p>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: 'REGISTRATION_CONFIRMATION',
    subject: `Registration Confirmed — ${registration.registrationNumber} | ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: 'Registration Confirmed',
      headline: `You're registered, ${registration.fullName}`,
      bodyHtml,
      ctaLabel: 'Open Participant Dashboard',
      ctaUrl: dashboardUrl,
    }),
    text: `Registration Confirmed for ${FTF_TITLE}. Registration ID: ${registration.registrationNumber}. Category: ${categoryTitle}. Dashboard: ${dashboardUrl}`,
    dedupeKey: `reg-confirm:${registration.id}`,
  });
}

export async function sendPaymentSuccessEmail({ registration, payment, competition }) {
  const baseUrl = getBaseUrl();
  const dashboardUrl = `${baseUrl}/dashboard/competitions/${FTF_SLUG}`;

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>Your payment for the optional <strong>Certificate + Trophy Recognition Package</strong> has been verified on our server.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#faf9f6;border:1px solid #e5d2a3;margin:18px 0;font-size:13px;">
      <tr><td style="color:#71717a;">Receipt Number</td><td style="font-weight:bold;">${escapeHtml(payment.receiptNumber)}</td></tr>
      <tr><td style="color:#71717a;">Registration ID</td><td style="font-weight:bold;">${escapeHtml(registration.registrationNumber)}</td></tr>
      <tr><td style="color:#71717a;">Razorpay Payment ID</td><td style="font-weight:bold;">${escapeHtml(payment.razorpayPaymentId || 'Verified')}</td></tr>
      <tr><td style="color:#71717a;">Amount Paid</td><td style="font-weight:bold;">₹${payment.amount}.00 INR</td></tr>
    </table>
    <p>Please ensure your Indian delivery address is saved in your dashboard so we can dispatch your commemorative trophy once the competition concludes.</p>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: 'PAYMENT_SUCCESS',
    subject: `Payment Receipt ${payment.receiptNumber} — ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: 'Payment Verified',
      headline: 'Recognition Package Confirmed',
      bodyHtml,
      ctaLabel: 'Manage Trophy Delivery',
      ctaUrl: dashboardUrl,
    }),
    text: `Payment verified for ${FTF_TITLE}. Receipt: ${payment.receiptNumber}. Amount: ₹${payment.amount}. Registration ID: ${registration.registrationNumber}.`,
    dedupeKey: `pay-success:${payment.id}`,
  });
}

export async function sendPaymentFailureEmail({ registration, payment, competition, reason }) {
  const baseUrl = getBaseUrl();
  const dashboardUrl = `${baseUrl}/dashboard/competitions/${FTF_SLUG}`;

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>Your recent payment attempt for the ₹499 Recognition Package could not be completed (${escapeHtml(reason || 'Transaction declined or cancelled')}).</p>
    <p><strong>Your competition registration (${escapeHtml(registration.registrationNumber)}) remains completely safe and active.</strong> You may retry payment anytime from your dashboard, or continue competing for free with full award eligibility.</p>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: 'PAYMENT_FAILURE',
    subject: `Payment Pending / Failed — ${registration.registrationNumber} | ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: 'Payment Incomplete',
      headline: 'Your entry is still active',
      bodyHtml,
      ctaLabel: 'Retry From Dashboard',
      ctaUrl: dashboardUrl,
    }),
    text: `Payment attempt failed for ${registration.registrationNumber} (${reason || 'Incomplete'}). Your entry remains active. Dashboard: ${dashboardUrl}`,
    dedupeKey: `pay-fail:${payment.razorpayOrderId}`,
  });
}

export async function sendSubmissionConfirmationEmail({ registration, submission, competition, count }) {
  const baseUrl = getBaseUrl();
  const dashboardUrl = `${baseUrl}/dashboard/competitions/${FTF_SLUG}/submit`;

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>We have received your photograph submission for <strong>${FTF_TITLE}</strong>.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#faf9f6;border:1px solid #e5d2a3;margin:18px 0;font-size:13px;">
      <tr><td style="color:#71717a;">Entry Title</td><td style="font-weight:bold;">${escapeHtml(submission.title)}</td></tr>
      <tr><td style="color:#71717a;">Device</td><td>${escapeHtml(submission.cameraDetails)}</td></tr>
      <tr><td style="color:#71717a;">Slots Used</td><td style="font-weight:bold;">${count} / ${competition.maxSubmissions}</td></tr>
    </table>
    <p>You may edit or replace your submissions until <strong>${escapeHtml(formatISTDate(competition.submissionDeadline, true))}</strong>.</p>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: 'SUBMISSION_CONFIRMATION',
    subject: `Photograph Received: "${submission.title}" | ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: 'Submission Received',
      headline: 'Your frame is in',
      bodyHtml,
      ctaLabel: 'View Submissions',
      ctaUrl: dashboardUrl,
    }),
    text: `Photograph "${submission.title}" submitted for ${FTF_TITLE} (${count}/${competition.maxSubmissions}).`,
    dedupeKey: `sub-confirm:${submission.id}`,
  });
}

export async function sendSubmissionRejectionEmail({ registration, submission, competition, reason }) {
  const baseUrl = getBaseUrl();
  const submitUrl = `${baseUrl}/dashboard/competitions/${FTF_SLUG}/submit`;

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>After review by the competition team, your photograph <strong>"${escapeHtml(submission.title)}"</strong> could not be approved for judging.</p>
    <div style="background:#fef2f2;border-left:3px solid #991b1b;padding:12px 16px;margin:16px 0;color:#7f1d1d;">
      <strong>Reason:</strong> ${escapeHtml(reason || 'Did not meet competition guidelines.')}
    </div>
    <p>If the submission window is open (or reopened by an administrator), you may upload a revised photograph from your submission page.</p>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: 'SUBMISSION_REJECTED',
    subject: `Action Needed: Submission "${submission.title}" Rejected | ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: 'Submission Review',
      headline: 'Revision required for your entry',
      bodyHtml,
      ctaLabel: 'Update Submission',
      ctaUrl: submitUrl,
    }),
    text: `Your submission "${submission.title}" for ${FTF_TITLE} was rejected. Reason: ${reason}.`,
    dedupeKey: null,
  });
}

export async function sendDeadlineReminderEmail({ registration, competition }) {
  const baseUrl = getBaseUrl();
  const submitUrl = `${baseUrl}/dashboard/competitions/${FTF_SLUG}/submit`;
  const dayKey = new Date().toISOString().slice(0, 10);

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>This is a friendly reminder that the photograph submission deadline for <strong>${FTF_TITLE}</strong> is approaching: <strong>${escapeHtml(formatISTDate(competition.submissionDeadline, true))}</strong>.</p>
    <p>You can upload up to ${competition.maxSubmissions} photographs in your chosen category before the portal closes automatically.</p>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: 'DEADLINE_REMINDER',
    subject: `Reminder: Submission Deadline Approaching | ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: 'Deadline Reminder',
      headline: 'Final call to own the frame',
      bodyHtml,
      ctaLabel: 'Submit Photographs',
      ctaUrl: submitUrl,
    }),
    text: `Reminder: Submission deadline for ${FTF_TITLE} is ${formatISTDate(competition.submissionDeadline, true)}. Submit at: ${submitUrl}`,
    dedupeKey: `deadline-rem:${registration.id}:${dayKey}`,
  });
}

export async function sendAwardAnnouncementEmail({ registration, award, competition }) {
  const baseUrl = getBaseUrl();
  const resultsUrl = `${baseUrl}/competitions/${FTF_SLUG}/results`;
  const isWinner = award.position <= 3;

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>Congratulations! Following blind jury evaluation across India, you have been officially recognised in <strong>${FTF_TITLE}</strong>:</p>
    <div style="text-align:center;background:#0a0a0b;color:#e5d2a3;padding:22px;margin:20px 0;border:1px solid #c5a059;">
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#c5a059;">Official Recognition</div>
      <div style="font-family:Georgia,serif;font-size:22px;color:#ffffff;margin-top:6px;">${escapeHtml(award.awardTitle)}</div>
    </div>
    <p>${isWinner ? 'As a Top 3 Winner, you will receive your official winner certificate and special winner recognition trophy regardless of your participation package.' : 'As a Top 10 Finalist, you will receive a personalised Certificate of Merit regardless of your participation package.'}</p>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: isWinner ? 'WINNER_ANNOUNCEMENT' : 'FINALIST_ANNOUNCEMENT',
    subject: `Congratulations! ${award.awardTitle} — ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: isWinner ? 'Official Winner' : 'Top 10 Finalist',
      headline: `Congratulations, ${registration.fullName}!`,
      bodyHtml,
      ctaLabel: 'View Official Results',
      ctaUrl: resultsUrl,
    }),
    text: `Congratulations! You have been awarded ${award.awardTitle} in ${FTF_TITLE}. Results: ${resultsUrl}`,
    dedupeKey: `award:${award.id}`,
  });
}

export async function sendCertificateIssuedEmail({ registration, certificate, competition }) {
  const baseUrl = getBaseUrl();
  const verifyUrl = `${baseUrl}/verify-certificate/${certificate.certificateNumber}`;
  const dashboardUrl = `${baseUrl}/dashboard/competitions/${FTF_SLUG}`;

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>Your official digital certificate for <strong>${FTF_TITLE}</strong> is now ready to download and verify online.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#faf9f6;border:1px solid #e5d2a3;margin:18px 0;font-size:13px;">
      <tr><td style="color:#71717a;">Certificate ID</td><td style="font-weight:bold;">${escapeHtml(certificate.certificateNumber)}</td></tr>
      <tr><td style="color:#71717a;">Type</td><td style="font-weight:bold;">${escapeHtml(certificate.awardLabel || certificate.certificateType)}</td></tr>
      <tr><td style="color:#71717a;">Verification Link</td><td><a href="${escapeHtml(verifyUrl)}" style="color:#8b6d2e;">${escapeHtml(verifyUrl)}</a></td></tr>
    </table>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: 'CERTIFICATE_ISSUED',
    subject: `Your Certificate Is Ready (${certificate.certificateNumber}) | ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: 'Certificate Issued',
      headline: 'Download your official PDF certificate',
      bodyHtml,
      ctaLabel: 'Download From Dashboard',
      ctaUrl: dashboardUrl,
    }),
    text: `Your certificate ${certificate.certificateNumber} for ${FTF_TITLE} is ready. Verify: ${verifyUrl}`,
    dedupeKey: `cert-issued:${certificate.id}`,
  });
}

export async function sendTrophyStatusEmail({ registration, trophyOrder, competition, statusType }) {
  const baseUrl = getBaseUrl();
  const dashboardUrl = `${baseUrl}/dashboard/competitions/${FTF_SLUG}`;
  const isDelivered = statusType === 'DELIVERED';

  const bodyHtml = `
    <p>Dear ${escapeHtml(registration.fullName)},</p>
    <p>${isDelivered ? 'Your commemorative trophy has been marked as <strong>Delivered</strong>. Thank you for being part of Frame the Fashion 2027!' : 'Great news! Your personalised <strong>Frame the Fashion 2027</strong> trophy has been dispatched.'}</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="background:#faf9f6;border:1px solid #e5d2a3;margin:18px 0;font-size:13px;">
      <tr><td style="color:#71717a;">Status</td><td style="font-weight:bold;">${escapeHtml(trophyOrder.orderStatus)}</td></tr>
      ${trophyOrder.courierCompany ? `<tr><td style="color:#71717a;">Courier Partner</td><td>${escapeHtml(trophyOrder.courierCompany)}</td></tr>` : ''}
      ${trophyOrder.trackingNumber ? `<tr><td style="color:#71717a;">Tracking Number</td><td style="font-weight:bold;">${escapeHtml(trophyOrder.trackingNumber)}</td></tr>` : ''}
    </table>
  `;

  return sendLoggedNotification({
    competitionId: competition.id,
    registrationId: registration.id,
    recipientEmail: registration.email,
    notificationType: isDelivered ? 'TROPHY_DELIVERED' : 'TROPHY_DISPATCHED',
    subject: `${isDelivered ? 'Trophy Delivered' : 'Trophy Dispatched'} — ${registration.registrationNumber} | ${FTF_TITLE}`,
    html: buildEditorialEmailHtml({
      badge: isDelivered ? 'Delivered' : 'Dispatched',
      headline: isDelivered ? 'Your trophy has arrived' : 'Your trophy is on its way',
      bodyHtml,
      ctaLabel: 'Track In Dashboard',
      ctaUrl: dashboardUrl,
    }),
    text: `Trophy ${isDelivered ? 'delivered' : 'dispatched'} for ${registration.registrationNumber}. Courier: ${trophyOrder.courierCompany || 'N/A'}, Tracking: ${trophyOrder.trackingNumber || 'N/A'}.`,
    dedupeKey: `trophy:${trophyOrder.id}:${statusType}`,
  });
}
