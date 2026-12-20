import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { requireAuth } from '@/lib/ftf/authz';
import {
  generateAnonymousCode,
  getCompetitionPhase,
  getOrSeedFTFCompetition,
  nextSequenceNumber,
} from '@/lib/ftf/service';
import { validateProfileUpdate, validateRegistrationInput } from '@/lib/ftf/validation';
import { sendRegistrationConfirmationEmail } from '@/lib/ftf/notifications';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Please sign in to access your registration.' }, { status: 401 });
    }

    const competition = await getOrSeedFTFCompetition();
    const registration = await prisma.competitionRegistration.findUnique({
      where: {
        competitionId_userId: {
          competitionId: competition.id,
          userId: session.user.id,
        },
      },
      include: {
        submissions: {
          orderBy: { createdAt: 'desc' },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            amount: true,
            currency: true,
            taxTreatment: true,
            razorpayOrderId: true,
            razorpayPaymentId: true,
            paymentStatus: true,
            signatureVerified: true,
            receiptNumber: true,
            failureReason: true,
            refundId: true,
            refundAmount: true,
            refundedAt: true,
            paidAt: true,
            createdAt: true,
          },
        },
        certificates: {
          where: { revoked: false },
          orderBy: { issuedAt: 'desc' },
        },
        trophyOrders: {
          orderBy: { createdAt: 'desc' },
        },
        awards: {
          where: { published: true },
        },
        dataRequests: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    const phase = getCompetitionPhase(competition);
    return NextResponse.json({
      registered: Boolean(registration),
      registration,
      competition: {
        id: competition.id,
        slug: competition.slug,
        title: competition.title,
        status: competition.status,
        packagePrice: competition.packagePrice,
        packageTaxIncluded: competition.packageTaxIncluded,
        maxSubmissions: competition.maxSubmissions,
        resultsPublished: competition.resultsPublished,
        dates: {
          registrationStartDate: competition.registrationStartDate,
          registrationEndDate: competition.registrationEndDate,
          submissionDeadline: competition.submissionDeadline,
          evaluationStartDate: competition.evaluationStartDate,
          evaluationEndDate: competition.evaluationEndDate,
          resultDate: competition.resultDate,
          certificateDate: competition.certificateDate,
          trophyDispatchDate: competition.trophyDispatchDate,
        },
      },
      phase,
    });
  } catch (error) {
    console.error('[FTF REGISTRATION GET ERROR]:', error);
    return NextResponse.json({ error: 'Failed to load registration details.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Please sign in or create an account to register.' }, { status: 401 });
    }

    const competition = await getOrSeedFTFCompetition();
    const phase = getCompetitionPhase(competition);
    if (!phase.registrationOpen) {
      return NextResponse.json(
        {
          error: phase.isBeforeReg
            ? 'Registrations have not opened yet.'
            : 'Registrations for Frame the Fashion 2027 are closed.',
        },
        { status: 400 }
      );
    }

    const body = await request.json();
    const validation = validateRegistrationInput(body, competition.minAge);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'Please fix the highlighted registration errors.', fieldErrors: validation.errors },
        { status: 400 }
      );
    }

    const clean = validation.data;

    // Duplicate protection: same user OR same email for this event
    const existingByUser = await prisma.competitionRegistration.findUnique({
      where: {
        competitionId_userId: {
          competitionId: competition.id,
          userId: session.user.id,
        },
      },
    });
    if (existingByUser) {
      return NextResponse.json(
        { error: `You are already registered (ID: ${existingByUser.registrationNumber}).`, registration: existingByUser },
        { status: 409 }
      );
    }

    const existingByEmail = await prisma.competitionRegistration.findUnique({
      where: {
        competitionId_email: {
          competitionId: competition.id,
          email: clean.email,
        },
      },
    });
    if (existingByEmail) {
      return NextResponse.json(
        { error: 'This email address is already registered for Frame the Fashion 2027.' },
        { status: 409 }
      );
    }

    const registration = await prisma.$transaction(async (tx) => {
      const registrationNumber = await nextSequenceNumber('FTF-2027-REG', 'UGS-FTF-2027', 6, tx);
      const anonymousCode = generateAnonymousCode();

      return tx.competitionRegistration.create({
        data: {
          registrationNumber,
          anonymousCode,
          competitionId: competition.id,
          userId: session.user.id,
          ...clean,
          // Never mark paid on registration! Paid package always starts as PENDING until server-verified payment.
          registrationStatus: 'CONFIRMED',
          paymentStatus: clean.packageType === 'RECOGNITION_499' ? 'PENDING' : 'NOT_REQUIRED',
        },
      });
    });

    await createAuditLog({
      userId: session.user.id,
      userEmail: session.user.email,
      action: 'FTF_REGISTRATION_CREATED',
      details: {
        registrationId: registration.id,
        registrationNumber: registration.registrationNumber,
        category: registration.category,
        packageType: registration.packageType,
        isMinor: registration.isMinor,
      },
    });

    // Send confirmation email (non-blocking error handling)
    sendRegistrationConfirmationEmail({ registration, competition }).catch((err) => {
      console.error('[FTF REG EMAIL ERROR]:', err);
    });

    return NextResponse.json({ success: true, registration }, { status: 201 });
  } catch (error) {
    if (error?.code === 'P2002') {
      return NextResponse.json({ error: 'Duplicate registration detected for this participant.' }, { status: 409 });
    }
    console.error('[FTF REGISTRATION POST ERROR]:', error);
    return NextResponse.json({ error: 'Failed to complete registration.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const competition = await getOrSeedFTFCompetition();
    const existing = await prisma.competitionRegistration.findUnique({
      where: {
        competitionId_userId: {
          competitionId: competition.id,
          userId: session.user.id,
        },
      },
      include: { trophyOrders: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Registration not found.' }, { status: 404 });
    }

    const body = await request.json();
    const validation = validateProfileUpdate(body);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'Please fix the validation errors.', fieldErrors: validation.errors },
        { status: 400 }
      );
    }

    const updated = await prisma.competitionRegistration.update({
      where: { id: existing.id },
      data: validation.data,
    });

    // Sync delivery address to any open trophy orders waiting for address
    if (validation.data.deliveryAddress && validation.data.deliveryPostalCode) {
      const pendingOrders = existing.trophyOrders.filter(
        (t) => t.orderStatus === 'ADDRESS_PENDING' || t.orderStatus === 'PENDING_PRODUCTION'
      );
      for (const order of pendingOrders) {
        await prisma.competitionTrophyOrder.update({
          where: { id: order.id },
          data: {
            participantName: updated.fullName,
            deliveryAddress: updated.deliveryAddress,
            city: updated.city,
            state: updated.state,
            postalCode: updated.deliveryPostalCode,
            phone: updated.phone,
            orderStatus: order.orderStatus === 'ADDRESS_PENDING' ? 'PENDING_PRODUCTION' : order.orderStatus,
          },
        });
      }
    }

    await createAuditLog({
      userId: session.user.id,
      userEmail: session.user.email,
      action: 'FTF_PROFILE_UPDATED',
      details: { registrationId: existing.id, fields: Object.keys(validation.data) },
    });

    return NextResponse.json({ success: true, registration: updated });
  } catch (error) {
    console.error('[FTF REGISTRATION PATCH ERROR]:', error);
    return NextResponse.json({ error: 'Failed to update profile.' }, { status: 500 });
  }
}
