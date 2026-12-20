import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { sendPaymentSuccessEmail } from './notifications';

/**
 * Shared idempotent helper used by both checkout verify API and Razorpay webhook.
 * Guarantees a payment can never be double-processed.
 */
export async function finalizeCompetitionPaymentPaid({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  verifiedSource,
  rawMeta,
}) {
  const payment = await prisma.competitionPayment.findUnique({
    where: { razorpayOrderId },
    include: { registration: true },
  });

  if (!payment) {
    return { status: 'not_found' };
  }

  if (payment.paymentStatus === 'PAID') {
    return { status: 'already_paid', payment, registration: payment.registration };
  }

  const competition = await prisma.competition.findUnique({
    where: { id: payment.registration.competitionId },
  });

  const now = new Date();
  const updatedPayment = await prisma.$transaction(async (tx) => {
    const pay = await tx.competitionPayment.update({
      where: { id: payment.id },
      data: {
        razorpayPaymentId: razorpayPaymentId || payment.razorpayPaymentId,
        razorpaySignature: razorpaySignature || payment.razorpaySignature,
        paymentStatus: 'PAID',
        signatureVerified: true,
        paidAt: payment.paidAt || now,
        rawMeta: rawMeta || payment.rawMeta || { verifiedSource },
      },
    });

    await tx.competitionRegistration.update({
      where: { id: payment.registrationId },
      data: {
        packageType: 'RECOGNITION_499',
        paymentStatus: 'PAID',
      },
    });

    const hasAddress = Boolean(
      payment.registration.deliveryAddress && payment.registration.deliveryPostalCode
    );

    await tx.competitionTrophyOrder.upsert({
      where: {
        registrationId_trophyType: {
          registrationId: payment.registrationId,
          trophyType: 'PARTICIPATION_COMMEMORATIVE',
        },
      },
      update: {},
      create: {
        competitionId: payment.registration.competitionId,
        registrationId: payment.registrationId,
        trophyType: 'PARTICIPATION_COMMEMORATIVE',
        participantName: payment.registration.fullName,
        personalizationText: payment.registration.fullName,
        deliveryAddress: payment.registration.deliveryAddress || null,
        city: payment.registration.city,
        state: payment.registration.state,
        postalCode: payment.registration.deliveryPostalCode || null,
        phone: payment.registration.phone,
        orderStatus: hasAddress ? 'PENDING_PRODUCTION' : 'ADDRESS_PENDING',
      },
    });

    return pay;
  });

  await createAuditLog({
    userId: payment.registration.userId,
    userEmail: payment.registration.email,
    action: 'FTF_PAYMENT_VERIFIED',
    details: {
      source: verifiedSource,
      registrationNumber: payment.registration.registrationNumber,
      razorpayOrderId,
      razorpayPaymentId,
      receiptNumber: updatedPayment.receiptNumber,
      amount: updatedPayment.amount,
    },
  });

  if (competition) {
    sendPaymentSuccessEmail({
      registration: payment.registration,
      payment: updatedPayment,
      competition,
    }).catch((err) => console.error('[FTF PAY SUCCESS EMAIL ERROR]:', err));
  }

  return { status: 'paid', payment: updatedPayment, registration: payment.registration };
}
