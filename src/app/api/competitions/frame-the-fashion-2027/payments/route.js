import crypto from 'crypto';
import Razorpay from 'razorpay';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { getBreaker } from '@/lib/circuitBreaker';
import { requireAuth } from '@/lib/ftf/authz';
import { FTF_SLUG } from '@/lib/ftf/constants';
import { getOrSeedFTFCompetition, nextSequenceNumber } from '@/lib/ftf/service';
import { sendPaymentFailureEmail } from '@/lib/ftf/notifications';
import { finalizeCompetitionPaymentPaid } from '@/lib/ftf/payments';

export const dynamic = 'force-dynamic';

function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!keyId || !keySecret) return null;
  return { client: new Razorpay({ key_id: keyId, key_secret: keySecret }), keyId, keySecret };
}

function timingSafeHexEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const rzp = getRazorpayClient();
    if (!rzp) {
      return NextResponse.json(
        { error: 'Payment gateway (Razorpay) is not configured on the server.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { action } = body;

    const competition = await getOrSeedFTFCompetition();
    const registration = await prisma.competitionRegistration.findUnique({
      where: {
        competitionId_userId: {
          competitionId: competition.id,
          userId: session.user.id,
        },
      },
      include: {
        payments: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!registration) {
      return NextResponse.json({ error: 'Please complete competition registration first.' }, { status: 404 });
    }

    // ACTION 1: CREATE SERVER-SIDE RAZORPAY ORDER
    if (action === 'create_order') {
      if (registration.paymentStatus === 'PAID') {
        return NextResponse.json(
          { error: 'You have already paid for the Recognition Package.' },
          { status: 409 }
        );
      }

      if (!body.refundPolicyAccepted && !registration.refundPolicyAccepted) {
        return NextResponse.json(
          { error: 'Please accept the cancellation and refund policy before checkout.' },
          { status: 400 }
        );
      }

      // Price is strictly sourced from DB — NEVER trusted from client
      const amountInr = competition.packagePrice;
      const amountPaise = amountInr * 100;
      const receiptNumber = await nextSequenceNumber('FTF-2027-RCPT', 'UGS-FTF27-RCP', 6);

      const razorpayBreaker = getBreaker('razorpay-ftf-orders', {
        failureThreshold: 3,
        recoveryTimeout: 30000,
      });

      let order;
      try {
        order = await razorpayBreaker.execute(() =>
          rzp.client.orders.create({
            amount: amountPaise,
            currency: 'INR',
            receipt: receiptNumber,
            notes: {
              type: 'COMPETITION_PACKAGE',
              slug: FTF_SLUG,
              competitionId: competition.id,
              registrationId: registration.id,
              registrationNumber: registration.registrationNumber,
              userId: session.user.id,
              receiptNumber,
            },
          })
        );
      } catch (err) {
        await createAuditLog({
          userId: session.user.id,
          userEmail: session.user.email,
          action: 'EXTERNAL_API_FAILURE',
          details: { service: 'razorpay', action: 'ftf.orders.create', error: err.message },
        });
        return NextResponse.json(
          { error: 'Payment gateway is temporarily unavailable. Your registration remains active.' },
          { status: 503 }
        );
      }

      const paymentRecord = await prisma.$transaction(async (tx) => {
        await tx.competitionRegistration.update({
          where: { id: registration.id },
          data: {
            packageType: 'RECOGNITION_499',
            paymentStatus: 'PENDING',
            refundPolicyAccepted: true,
          },
        });

        return tx.competitionPayment.create({
          data: {
            registrationId: registration.id,
            amount: amountInr,
            amountPaise,
            currency: 'INR',
            taxTreatment: competition.packageTaxIncluded
              ? 'INCLUSIVE_OF_APPLICABLE_TAXES'
              : 'TAXES_ADDITIONAL_IF_APPLICABLE',
            razorpayOrderId: order.id,
            paymentStatus: 'CREATED',
            signatureVerified: false,
            receiptNumber,
          },
        });
      });

      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_ORDER_CREATED',
        details: {
          orderId: order.id,
          receiptNumber,
          amount: amountInr,
          registrationNumber: registration.registrationNumber,
        },
      });

      return NextResponse.json({
        success: true,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: rzp.keyId,
        receiptNumber,
        paymentId: paymentRecord.id,
        prefill: {
          name: registration.fullName,
          email: registration.email,
          contact: registration.phone,
        },
      });
    }

    // ACTION 2: VERIFY SIGNATURE SERVER-SIDE (never trusts frontend status alone!)
    if (action === 'verify') {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return NextResponse.json({ error: 'Missing Razorpay verification fields.' }, { status: 400 });
      }

      // Ensure order actually belongs to THIS user's registration
      const paymentRow = await prisma.competitionPayment.findUnique({
        where: { razorpayOrderId: razorpay_order_id },
      });
      if (!paymentRow || paymentRow.registrationId !== registration.id) {
        return NextResponse.json({ error: 'Payment order not found for this account.' }, { status: 404 });
      }

      const expectedSig = crypto
        .createHmac('sha256', rzp.keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (!timingSafeHexEqual(expectedSig, razorpay_signature)) {
        await createAuditLog({
          userId: session.user.id,
          userEmail: session.user.email,
          action: 'FTF_PAYMENT_SIGNATURE_INVALID',
          details: { razorpay_order_id, razorpay_payment_id },
        });
        return NextResponse.json({ error: 'Invalid payment signature. Transaction rejected.' }, { status: 400 });
      }

      // Double-check directly with Razorpay server API that payment is captured/authorized for exact amount
      try {
        const fetchedPayment = await rzp.client.payments.fetch(razorpay_payment_id);
        if (
          fetchedPayment.order_id !== razorpay_order_id ||
          fetchedPayment.amount !== paymentRow.amountPaise ||
          !['captured', 'authorized'].includes(fetchedPayment.status)
        ) {
          return NextResponse.json(
            { error: 'Payment has not been confirmed by Razorpay yet. It will update automatically once settled.' },
            { status: 400 }
          );
        }
      } catch (fetchErr) {
        console.warn('[FTF RAZORPAY FETCH WARN]: Could not confirm via payments.fetch:', fetchErr.message);
        // Do NOT mark paid on fetch failure in production unless webhook confirms!
        if (process.env.NODE_ENV === 'production') {
          return NextResponse.json(
            { error: 'Payment verification is pending gateway confirmation. Please wait a moment and refresh.' },
            { status: 202 }
          );
        }
      }

      const result = await finalizeCompetitionPaymentPaid({
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
        verifiedSource: 'CHECKOUT_VERIFY',
      });

      return NextResponse.json({
        success: true,
        duplicate: result.status === 'already_paid',
        payment: result.payment,
      });
    }

    // ACTION 3: RECORD FAILED / CANCELLED ATTEMPT (keeps registration active & unpaid)
    if (action === 'mark_failed') {
      const { razorpay_order_id, reason } = body;
      if (!razorpay_order_id) {
        return NextResponse.json({ error: 'Order ID is required.' }, { status: 400 });
      }
      const paymentRow = await prisma.competitionPayment.findUnique({
        where: { razorpayOrderId: razorpay_order_id },
      });
      if (!paymentRow || paymentRow.registrationId !== registration.id) {
        return NextResponse.json({ error: 'Payment order not found.' }, { status: 404 });
      }
      // Never downgrade an already-paid payment
      if (paymentRow.paymentStatus === 'PAID') {
        return NextResponse.json({ success: true, alreadyPaid: true });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const pay = await tx.competitionPayment.update({
          where: { id: paymentRow.id },
          data: {
            paymentStatus: 'FAILED',
            failureReason: String(reason || 'Payment failed or cancelled by user').slice(0, 300),
          },
        });
        await tx.competitionRegistration.update({
          where: { id: registration.id },
          data: {
            paymentStatus: 'FAILED',
          },
        });
        return pay;
      });

      await createAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        action: 'FTF_PAYMENT_FAILED',
        details: { razorpay_order_id, reason: updated.failureReason },
      });

      sendPaymentFailureEmail({
        registration,
        payment: updated,
        competition,
        reason: updated.failureReason,
      }).catch((err) => console.error('[FTF PAY FAIL EMAIL ERROR]:', err));

      return NextResponse.json({ success: true, payment: updated });
    }

    return NextResponse.json({ error: 'Invalid payment action.' }, { status: 400 });
  } catch (error) {
    console.error('[FTF PAYMENTS ERROR]:', error);
    return NextResponse.json({ error: 'Internal payment processing error.' }, { status: 500 });
  }
}
