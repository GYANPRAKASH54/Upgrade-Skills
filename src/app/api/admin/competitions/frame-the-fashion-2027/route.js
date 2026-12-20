import Razorpay from 'razorpay';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { requireAdmin } from '@/lib/ftf/authz';
import { FTF_AWARD_TYPES, FTF_TROPHY_STATUSES } from '@/lib/ftf/constants';
import {
  computeAdminLeaderboard,
  generateVerificationCode,
  getOrSeedFTFCompetition,
  nextSequenceNumber,
} from '@/lib/ftf/service';
import {
  sendAwardAnnouncementEmail,
  sendCertificateIssuedEmail,
  sendDeadlineReminderEmail,
  sendSubmissionRejectionEmail,
  sendTrophyStatusEmail,
} from '@/lib/ftf/notifications';
import { finalizeCompetitionPaymentPaid } from '@/lib/ftf/payments';
import { cleanText } from '@/lib/ftf/validation';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: 'Forbidden. Administrator access required.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = cleanText(searchParams.get('search') || '', 100);
    const categoryFilter = cleanText(searchParams.get('category') || '', 40);
    const stateFilter = cleanText(searchParams.get('state') || '', 80);
    const paymentFilter = cleanText(searchParams.get('paymentStatus') || '', 40);

    const competition = await getOrSeedFTFCompetition();

    const regWhere = { competitionId: competition.id };
    if (categoryFilter) regWhere.category = categoryFilter;
    if (stateFilter) regWhere.state = stateFilter;
    if (paymentFilter) regWhere.paymentStatus = paymentFilter;
    if (search) {
      regWhere.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { registrationNumber: { contains: search, mode: 'insensitive' } },
        { city: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [
      allRegs,
      filteredRegs,
      submissions,
      payments,
      announcements,
      certificates,
      trophyOrders,
      awards,
      dataRequests,
      auditLogs,
      juryUsers,
      leaderboard,
    ] = await Promise.all([
      prisma.competitionRegistration.findMany({
        where: { competitionId: competition.id },
        select: {
          id: true,
          category: true,
          state: true,
          packageType: true,
          paymentStatus: true,
          registrationStatus: true,
        },
      }),
      prisma.competitionRegistration.findMany({
        where: regWhere,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { submissions: true } },
          payments: { orderBy: { createdAt: 'desc' }, take: 1 },
          certificates: { where: { revoked: false } },
          trophyOrders: true,
          awards: true,
        },
      }),
      prisma.competitionSubmission.findMany({
        where: { competitionId: competition.id },
        orderBy: { createdAt: 'desc' },
        include: {
          registration: {
            select: {
              id: true,
              registrationNumber: true,
              anonymousCode: true,
              fullName: true,
              email: true,
              city: true,
              state: true,
              category: true,
              packageType: true,
              photoPublicationConsent: true,
            },
          },
          judgings: {
            include: { judge: { select: { name: true, email: true } } },
          },
        },
      }),
      prisma.competitionPayment.findMany({
        where: { registration: { competitionId: competition.id } },
        orderBy: { createdAt: 'desc' },
        include: {
          registration: {
            select: {
              registrationNumber: true,
              fullName: true,
              email: true,
            },
          },
        },
      }),
      prisma.competitionAnnouncement.findMany({
        where: { competitionId: competition.id },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.competitionCertificate.findMany({
        where: { competitionId: competition.id },
        orderBy: { issuedAt: 'desc' },
        include: {
          registration: {
            select: { registrationNumber: true, email: true, packageType: true },
          },
        },
      }),
      prisma.competitionTrophyOrder.findMany({
        where: { competitionId: competition.id },
        orderBy: { createdAt: 'desc' },
        include: {
          registration: {
            select: { registrationNumber: true, email: true, packageType: true, paymentStatus: true },
          },
        },
      }),
      prisma.competitionAward.findMany({
        where: { competitionId: competition.id },
        orderBy: { position: 'asc' },
        include: {
          registration: {
            select: { registrationNumber: true, fullName: true, email: true, category: true, packageType: true },
          },
          submission: { select: { id: true, title: true, imageUrl: true, averageScore: true } },
        },
      }),
      prisma.competitionDataRequest.findMany({
        where: { registration: { competitionId: competition.id } },
        orderBy: { createdAt: 'desc' },
        include: {
          registration: { select: { registrationNumber: true, fullName: true, email: true } },
        },
      }),
      prisma.auditLog.findMany({
        where: {
          action: { startsWith: 'FTF_' },
        },
        orderBy: { timestamp: 'desc' },
        take: 100,
      }),
      prisma.user.findMany({
        where: { role: { in: ['JURY', 'ADMIN'] } },
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: 'asc' },
      }),
      computeAdminLeaderboard(competition.id),
    ]);

    // Aggregate statistics
    const byCategory = {};
    const byState = {};
    let freeCount = 0;
    let paidPackageSelectedCount = 0;
    let paidConfirmedCount = 0;
    for (const r of allRegs) {
      byCategory[r.category] = (byCategory[r.category] || 0) + 1;
      byState[r.state] = (byState[r.state] || 0) + 1;
      if (r.packageType === 'RECOGNITION_499') {
        paidPackageSelectedCount++;
        if (r.paymentStatus === 'PAID') paidConfirmedCount++;
      } else {
        freeCount++;
      }
    }

    const totalRevenue = payments
      .filter((p) => p.paymentStatus === 'PAID')
      .reduce((acc, p) => acc + p.amount, 0);
    const pendingPayments = payments.filter((p) => p.paymentStatus === 'CREATED' || p.paymentStatus === 'PENDING').length;
    const successfulPayments = payments.filter((p) => p.paymentStatus === 'PAID').length;
    const pendingTrophies = trophyOrders.filter((t) => t.orderStatus !== 'DELIVERED').length;

    return NextResponse.json({
      competition,
      stats: {
        totalRegistrations: allRegs.length,
        freeRegistrations: freeCount,
        paidPackageSelected: paidPackageSelectedCount,
        paidRegistrations: paidConfirmedCount,
        totalRevenue,
        totalSubmissions: submissions.length,
        approvedSubmissions: submissions.filter((s) => s.submissionStatus === 'APPROVED').length,
        rejectedSubmissions: submissions.filter((s) => s.submissionStatus === 'REJECTED').length,
        pendingPayments,
        successfulPayments,
        pendingTrophies,
        totalTrophies: trophyOrders.length,
        certificatesIssued: certificates.filter((c) => !c.revoked).length,
        byCategory,
        byState,
      },
      registrations: filteredRegs,
      submissions,
      payments,
      announcements,
      certificates,
      trophyOrders,
      awards,
      dataRequests,
      auditLogs,
      juryUsers,
      leaderboard,
    });
  } catch (error) {
    console.error('[FTF ADMIN GET ERROR]:', error);
    return NextResponse.json({ error: 'Failed to load admin competition data.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: 'Forbidden. Administrator access required.' }, { status: 403 });
    }

    const body = await request.json();
    const { action } = body;
    const competition = await getOrSeedFTFCompetition();

    // 1. Update event dates, status, pricing, rules
    if (action === 'update_settings') {
      const dateFields = [
        'registrationStartDate',
        'registrationEndDate',
        'submissionDeadline',
        'evaluationStartDate',
        'evaluationEndDate',
        'resultDate',
        'certificateDate',
        'trophyDispatchDate',
      ];
      const data = {};
      for (const f of dateFields) {
        if (body[f]) {
          const parsed = new Date(body[f]);
          if (Number.isNaN(parsed.getTime())) {
            return NextResponse.json({ error: `Invalid date for ${f}.` }, { status: 400 });
          }
          data[f] = parsed;
        }
      }
      if (data.registrationStartDate) data.startDate = data.registrationStartDate;
      if (data.submissionDeadline) data.endDate = data.submissionDeadline;

      if (body.status && ['REGISTRATIONS_OPEN', 'REGISTRATIONS_CLOSED', 'EVALUATION', 'RESULT'].includes(body.status)) {
        data.status = body.status;
      }
      if (body.packagePrice !== undefined) {
        const price = Number(body.packagePrice);
        if (!Number.isInteger(price) || price < 0 || price > 100000) {
          return NextResponse.json({ error: 'Invalid package price.' }, { status: 400 });
        }
        data.packagePrice = price;
      }
      if (body.contactEmail) data.contactEmail = cleanText(body.contactEmail, 160);
      if (body.rules) data.rules = cleanText(body.rules, 6000);

      const updated = await prisma.competition.update({
        where: { id: competition.id },
        data,
      });

      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_SETTINGS_UPDATED',
        details: { updatedFields: Object.keys(data) },
      });

      return NextResponse.json({ success: true, competition: updated });
    }

    // 2. Approve or reject a photograph submission
    if (action === 'review_submission') {
      const { submissionId, decision, reason } = body;
      if (!submissionId || !['APPROVED', 'REJECTED'].includes(decision)) {
        return NextResponse.json({ error: 'Valid submission ID and decision are required.' }, { status: 400 });
      }
      if (decision === 'REJECTED' && !cleanText(reason, 400)) {
        return NextResponse.json({ error: 'Please provide a reason for rejecting this submission.' }, { status: 400 });
      }

      const submission = await prisma.competitionSubmission.findUnique({
        where: { id: submissionId },
        include: { registration: true },
      });
      if (!submission || submission.competitionId !== competition.id) {
        return NextResponse.json({ error: 'Submission not found.' }, { status: 404 });
      }

      const updated = await prisma.competitionSubmission.update({
        where: { id: submissionId },
        data: {
          submissionStatus: decision,
          rejectionReason: decision === 'REJECTED' ? cleanText(reason, 400) : null,
          reviewedBy: session.user.email,
          reviewedAt: new Date(),
        },
      });

      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: `FTF_SUBMISSION_${decision}`,
        details: { submissionId, title: submission.title, reason: updated.rejectionReason },
      });

      if (decision === 'REJECTED') {
        sendSubmissionRejectionEmail({
          registration: submission.registration,
          submission: updated,
          competition,
          reason: updated.rejectionReason,
        }).catch(() => {});
      }

      return NextResponse.json({ success: true, submission: updated });
    }

    // 3. Reopen or lock submissions for a specific participant
    if (action === 'toggle_submission_reopen') {
      const { registrationId, reopened } = body;
      const updated = await prisma.competitionRegistration.update({
        where: { id: registrationId },
        data: { submissionReopened: Boolean(reopened) },
      });
      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_SUBMISSION_REOPEN_TOGGLED',
        details: { registrationNumber: updated.registrationNumber, reopened: updated.submissionReopened },
      });
      return NextResponse.json({ success: true, registration: updated });
    }

    // 4. Create or toggle announcement
    if (action === 'create_announcement') {
      const title = cleanText(body.title, 160);
      const message = cleanText(body.message, 1500);
      if (title.length < 3 || message.length < 5) {
        return NextResponse.json({ error: 'Title and message are required.' }, { status: 400 });
      }
      const ann = await prisma.competitionAnnouncement.create({
        data: {
          competitionId: competition.id,
          title,
          message,
          isPublished: true,
          createdById: session.user.id,
        },
      });
      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_ANNOUNCEMENT_CREATED',
        details: { id: ann.id, title },
      });
      return NextResponse.json({ success: true, announcement: ann });
    }

    if (action === 'delete_announcement') {
      await prisma.competitionAnnouncement.delete({ where: { id: body.announcementId } });
      return NextResponse.json({ success: true });
    }

    // 5. Verify a pending payment directly against Razorpay server API
    if (action === 'verify_payment') {
      const payment = await prisma.competitionPayment.findUnique({
        where: { id: body.paymentId },
        include: { registration: true },
      });
      if (!payment) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
      if (payment.paymentStatus === 'PAID') return NextResponse.json({ success: true, alreadyPaid: true });

      const keyId = process.env.RAZORPAY_KEY_ID || '';
      const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
      if (!keyId || !keySecret) {
        return NextResponse.json({ error: 'Razorpay credentials not configured.' }, { status: 503 });
      }
      const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const orderPayments = await rzp.orders.fetchPayments(payment.razorpayOrderId);
      const captured = orderPayments.items?.find((p) => p.status === 'captured' || p.status === 'authorized');
      if (!captured) {
        return NextResponse.json({ error: 'No captured payment found at Razorpay for this order yet.' }, { status: 400 });
      }
      const result = await finalizeCompetitionPaymentPaid({
        razorpayOrderId: payment.razorpayOrderId,
        razorpayPaymentId: captured.id,
        verifiedSource: 'ADMIN_MANUAL_SYNC',
        rawMeta: { status: captured.status, method: captured.method },
      });
      return NextResponse.json({ success: true, result });
    }

    // 6. Issue refund via Razorpay
    if (action === 'refund_payment') {
      const payment = await prisma.competitionPayment.findUnique({
        where: { id: body.paymentId },
        include: { registration: true },
      });
      if (!payment || payment.paymentStatus !== 'PAID' || !payment.razorpayPaymentId) {
        return NextResponse.json({ error: 'Only verified PAID transactions can be refunded.' }, { status: 400 });
      }
      const refundReason = cleanText(body.reason || 'Admin initiated refund', 300);

      const keyId = process.env.RAZORPAY_KEY_ID || '';
      const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
      if (!keyId || !keySecret) {
        return NextResponse.json({ error: 'Razorpay credentials not configured.' }, { status: 503 });
      }
      const rzp = new Razorpay({ key_id: keyId, key_secret: keySecret });
      const refund = await rzp.payments.refund(payment.razorpayPaymentId, {
        amount: payment.amountPaise,
        notes: { reason: refundReason, receiptNumber: payment.receiptNumber },
      });

      const updatedPay = await prisma.competitionPayment.update({
        where: { id: payment.id },
        data: {
          paymentStatus: 'REFUNDED',
          refundId: refund.id,
          refundAmount: Math.round((refund.amount || payment.amountPaise) / 100),
          refundReason,
          refundedAt: new Date(),
        },
      });
      await prisma.competitionRegistration.update({
        where: { id: payment.registrationId },
        data: { paymentStatus: 'REFUNDED' },
      });
      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_PAYMENT_REFUNDED',
        details: { paymentId: payment.id, refundId: refund.id, reason: refundReason },
      });
      return NextResponse.json({ success: true, payment: updatedPay });
    }

    // 7. Assign/update an award (Top 3 or Top 10 Finalist — EQUAL for Free & Paid!)
    if (action === 'assign_award') {
      const { registrationId, submissionId, position } = body;
      const posNum = Number(position);
      if (!registrationId || !Number.isInteger(posNum) || posNum < 1 || posNum > 10) {
        return NextResponse.json({ error: 'Registration ID and position (1–10) are required.' }, { status: 400 });
      }

      const reg = await prisma.competitionRegistration.findUnique({ where: { id: registrationId } });
      if (!reg || reg.competitionId !== competition.id) {
        return NextResponse.json({ error: 'Registration not found.' }, { status: 404 });
      }

      const awardType =
        posNum === 1
          ? 'CHAMPION'
          : posNum === 2
          ? 'FIRST_RUNNER_UP'
          : posNum === 3
          ? 'SECOND_RUNNER_UP'
          : 'TOP_10_FINALIST';
      const meta = FTF_AWARD_TYPES[awardType];
      const awardTitle = posNum <= 3 ? meta.title : `Top 10 Finalist (#${posNum}) — Certificate of Merit`;

      // Remove existing award on that position if held by another participant
      await prisma.competitionAward.deleteMany({
        where: {
          competitionId: competition.id,
          position: posNum,
          registrationId: { not: registrationId },
        },
      });

      const award = await prisma.competitionAward.upsert({
        where: {
          competitionId_registrationId: {
            competitionId: competition.id,
            registrationId,
          },
        },
        update: {
          submissionId: submissionId || null,
          awardType,
          position: posNum,
          awardTitle,
          approvedBy: session.user.email,
          approvedAt: new Date(),
        },
        create: {
          competitionId: competition.id,
          registrationId,
          submissionId: submissionId || null,
          awardType,
          position: posNum,
          awardTitle,
          published: competition.resultsPublished,
          approvedBy: session.user.email,
          approvedAt: new Date(),
        },
      });

      // Automatically issue winner / merit certificate regardless of package!
      const certNum = await nextSequenceNumber('FTF-2027-CERT-AWARD', 'UGS-FTF27-AWD', 6);
      const cert = await prisma.competitionCertificate.upsert({
        where: {
          registrationId_certificateType: {
            registrationId,
            certificateType: meta.certType,
          },
        },
        update: {
          recipientName: reg.fullName,
          awardLabel: awardTitle,
          revoked: false,
        },
        create: {
          competitionId: competition.id,
          registrationId,
          certificateNumber: certNum,
          certificateType: meta.certType,
          recipientName: reg.fullName,
          awardLabel: awardTitle,
          category: reg.category,
          pdfUrl: `/api/competitions/frame-the-fashion-2027/certificates/${certNum}/pdf`,
          verificationCode: generateVerificationCode(),
        },
      });

      await prisma.competitionAward.update({
        where: { id: award.id },
        data: { certificateId: cert.id },
      });

      // Automatically create special winner trophy order for Top 3 regardless of FREE/PAID package!
      if (posNum <= 3) {
        const hasAddress = Boolean(reg.deliveryAddress && reg.deliveryPostalCode);
        await prisma.competitionTrophyOrder.upsert({
          where: {
            registrationId_trophyType: {
              registrationId,
              trophyType: 'WINNER_SPECIAL',
            },
          },
          update: {
            personalizationText: `${reg.fullName} — ${meta.title}`,
          },
          create: {
            competitionId: competition.id,
            registrationId,
            trophyType: 'WINNER_SPECIAL',
            participantName: reg.fullName,
            personalizationText: `${reg.fullName} — ${meta.title}`,
            deliveryAddress: reg.deliveryAddress || null,
            city: reg.city,
            state: reg.state,
            postalCode: reg.deliveryPostalCode || null,
            phone: reg.phone,
            orderStatus: hasAddress ? 'PENDING_PRODUCTION' : 'ADDRESS_PENDING',
          },
        });
      }

      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_AWARD_ASSIGNED',
        details: { registrationNumber: reg.registrationNumber, position: posNum, awardTitle, packageType: reg.packageType },
      });

      return NextResponse.json({ success: true, award, certificate: cert });
    }

    // 8. Approve & publish (or unpublish) official results
    if (action === 'publish_results') {
      const publish = Boolean(body.publish);
      await prisma.$transaction([
        prisma.competition.update({
          where: { id: competition.id },
          data: {
            resultsPublished: publish,
            status: publish ? 'RESULT' : 'EVALUATION',
            resultsApprovedBy: publish ? session.user.email : null,
            resultsApprovedAt: publish ? new Date() : null,
          },
        }),
        prisma.competitionAward.updateMany({
          where: { competitionId: competition.id },
          data: { published: publish },
        }),
      ]);

      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: publish ? 'FTF_RESULTS_PUBLISHED' : 'FTF_RESULTS_UNPUBLISHED',
        details: { approvedBy: session.user.email },
      });

      if (publish) {
        const awards = await prisma.competitionAward.findMany({
          where: { competitionId: competition.id, published: true },
          include: { registration: true },
        });
        for (const a of awards) {
          sendAwardAnnouncementEmail({ registration: a.registration, award: a, competition }).catch(() => {});
        }
      }

      return NextResponse.json({ success: true, resultsPublished: publish });
    }

    // 9. Generate participation certificate(s) (STRICTLY PAID participants only!)
    if (action === 'issue_participation_certificate') {
      const reg = await prisma.competitionRegistration.findUnique({ where: { id: body.registrationId } });
      if (!reg || reg.competitionId !== competition.id) {
        return NextResponse.json({ error: 'Registration not found.' }, { status: 404 });
      }
      if (reg.packageType !== 'RECOGNITION_499' || reg.paymentStatus !== 'PAID') {
        return NextResponse.json(
          { error: 'Participation certificates are issued only for verified ₹499 Recognition Package participants.' },
          { status: 400 }
        );
      }

      const certNum = await nextSequenceNumber('FTF-2027-CERT-PART', 'UGS-FTF27-PRT', 6);
      const cert = await prisma.competitionCertificate.upsert({
        where: {
          registrationId_certificateType: {
            registrationId: reg.id,
            certificateType: 'PARTICIPATION',
          },
        },
        update: { recipientName: reg.fullName, revoked: false },
        create: {
          competitionId: competition.id,
          registrationId: reg.id,
          certificateNumber: certNum,
          certificateType: 'PARTICIPATION',
          recipientName: reg.fullName,
          awardLabel: 'Official Participation',
          category: reg.category,
          pdfUrl: `/api/competitions/frame-the-fashion-2027/certificates/${certNum}/pdf`,
          verificationCode: generateVerificationCode(),
        },
      });

      sendCertificateIssuedEmail({ registration: reg, certificate: cert, competition }).catch(() => {});
      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_CERTIFICATE_ISSUED',
        details: { certificateNumber: cert.certificateNumber, registrationNumber: reg.registrationNumber },
      });

      return NextResponse.json({ success: true, certificate: cert });
    }

    if (action === 'bulk_issue_participation_certificates') {
      const paidRegs = await prisma.competitionRegistration.findMany({
        where: {
          competitionId: competition.id,
          packageType: 'RECOGNITION_499',
          paymentStatus: 'PAID',
        },
      });
      let issuedCount = 0;
      for (const reg of paidRegs) {
        const exists = await prisma.competitionCertificate.findUnique({
          where: {
            registrationId_certificateType: {
              registrationId: reg.id,
              certificateType: 'PARTICIPATION',
            },
          },
        });
        if (!exists) {
          const certNum = await nextSequenceNumber('FTF-2027-CERT-PART', 'UGS-FTF27-PRT', 6);
          const cert = await prisma.competitionCertificate.create({
            data: {
              competitionId: competition.id,
              registrationId: reg.id,
              certificateNumber: certNum,
              certificateType: 'PARTICIPATION',
              recipientName: reg.fullName,
              awardLabel: 'Official Participation',
              category: reg.category,
              pdfUrl: `/api/competitions/frame-the-fashion-2027/certificates/${certNum}/pdf`,
              verificationCode: generateVerificationCode(),
            },
          });
          sendCertificateIssuedEmail({ registration: reg, certificate: cert, competition }).catch(() => {});
          issuedCount++;
        }
      }
      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_BULK_CERTIFICATES_ISSUED',
        details: { issuedCount },
      });
      return NextResponse.json({ success: true, issuedCount });
    }

    // 10. Manage trophy fulfilment order
    if (action === 'update_trophy_order') {
      const { trophyOrderId, orderStatus, courierCompany, trackingNumber, personalizationText, notes } = body;
      if (!trophyOrderId || !FTF_TROPHY_STATUSES.includes(orderStatus)) {
        return NextResponse.json({ error: 'Valid trophy order ID and status are required.' }, { status: 400 });
      }
      const existing = await prisma.competitionTrophyOrder.findUnique({
        where: { id: trophyOrderId },
        include: { registration: true },
      });
      if (!existing) return NextResponse.json({ error: 'Trophy order not found.' }, { status: 404 });

      const updated = await prisma.competitionTrophyOrder.update({
        where: { id: trophyOrderId },
        data: {
          orderStatus,
          courierCompany: courierCompany !== undefined ? cleanText(courierCompany, 100) || null : existing.courierCompany,
          trackingNumber: trackingNumber !== undefined ? cleanText(trackingNumber, 100) || null : existing.trackingNumber,
          personalizationText: personalizationText !== undefined ? cleanText(personalizationText, 160) || null : existing.personalizationText,
          notes: notes !== undefined ? cleanText(notes, 400) || null : existing.notes,
          dispatchDate:
            orderStatus === 'DISPATCHED' && !existing.dispatchDate ? new Date() : existing.dispatchDate,
          deliveredDate:
            orderStatus === 'DELIVERED' && !existing.deliveredDate ? new Date() : existing.deliveredDate,
        },
      });

      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_TROPHY_UPDATED',
        details: {
          trophyOrderId,
          registrationNumber: existing.registration.registrationNumber,
          orderStatus,
          trackingNumber: updated.trackingNumber,
        },
      });

      if (orderStatus === 'DISPATCHED' || orderStatus === 'DELIVERED') {
        sendTrophyStatusEmail({
          registration: existing.registration,
          trophyOrder: updated,
          competition,
          statusType: orderStatus,
        }).catch(() => {});
      }

      return NextResponse.json({ success: true, trophyOrder: updated });
    }

    // 11. Promote/demote user to JURY role
    if (action === 'assign_jury_role') {
      const email = cleanText(body.email, 180).toLowerCase();
      const targetRole = body.role === 'STUDENT' ? 'STUDENT' : 'JURY';
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) return NextResponse.json({ error: 'No UpGradeSkills account found for that email.' }, { status: 404 });
      if (user.role === 'ADMIN') {
        return NextResponse.json({ error: 'Cannot change an ADMIN role from this panel.' }, { status: 400 });
      }
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { role: targetRole },
        select: { id: true, name: true, email: true, role: true },
      });
      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_JURY_ROLE_UPDATED',
        details: { targetEmail: email, role: targetRole },
      });
      return NextResponse.json({ success: true, user: updated });
    }

    // 12. Send deadline reminders to participants with < 1 submission (or all active)
    if (action === 'send_deadline_reminders') {
      const regs = await prisma.competitionRegistration.findMany({
        where: {
          competitionId: competition.id,
          registrationStatus: { notIn: ['WITHDRAWN', 'DISQUALIFIED'] },
        },
        include: { _count: { select: { submissions: true } } },
      });
      let sent = 0;
      for (const r of regs) {
        if (body.onlyMissingSubmissions && r._count.submissions > 0) continue;
        const res = await sendDeadlineReminderEmail({ registration: r, competition });
        if (!res.skipped) sent++;
      }
      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_REMINDERS_SENT',
        details: { sent },
      });
      return NextResponse.json({ success: true, sent });
    }

    // 13. Resolve data/photo removal request
    if (action === 'resolve_data_request') {
      const { requestId, status, adminNote } = body;
      if (!['IN_REVIEW', 'COMPLETED', 'DECLINED'].includes(status)) {
        return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
      }
      const updated = await prisma.competitionDataRequest.update({
        where: { id: requestId },
        data: { status, adminNote: cleanText(adminNote, 400) || null },
      });
      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_DATA_REQUEST_UPDATED',
        details: { requestId, status },
      });
      return NextResponse.json({ success: true, dataRequest: updated });
    }

    return NextResponse.json({ error: 'Invalid admin action.' }, { status: 400 });
  } catch (error) {
    console.error('[FTF ADMIN POST ERROR]:', error);
    return NextResponse.json({ error: error.message || 'Admin action failed.' }, { status: 500 });
  }
}
