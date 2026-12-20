import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { requireAuth } from '@/lib/ftf/authz';
import { getOrSeedFTFCompetition } from '@/lib/ftf/service';
import { cleanText } from '@/lib/ftf/validation';

export const dynamic = 'force-dynamic';

const VALID_TYPES = new Set(['DATA_REMOVAL', 'PHOTO_REMOVAL', 'WITHDRAW_ENTRY']);

export async function POST(request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = await request.json();
    const requestType = cleanText(body.requestType, 40).toUpperCase();
    const reason = cleanText(body.reason, 800);

    if (!VALID_TYPES.has(requestType)) {
      return NextResponse.json({ error: 'Select a valid request type.' }, { status: 400 });
    }
    if (reason.length < 10) {
      return NextResponse.json({ error: 'Please provide at least 10 characters explaining your request.' }, { status: 400 });
    }

    const competition = await getOrSeedFTFCompetition();
    const registration = await prisma.competitionRegistration.findUnique({
      where: {
        competitionId_userId: {
          competitionId: competition.id,
          userId: session.user.id,
        },
      },
    });

    if (!registration) {
      return NextResponse.json({ error: 'Registration not found.' }, { status: 404 });
    }

    const created = await prisma.competitionDataRequest.create({
      data: {
        registrationId: registration.id,
        userId: session.user.id,
        requestType,
        reason,
      },
    });

    await createAuditLog({
      userId: session.user.id,
      userEmail: session.user.email,
      action: 'FTF_DATA_REQUEST_CREATED',
      details: { requestId: created.id, requestType, registrationNumber: registration.registrationNumber },
    });

    return NextResponse.json({ success: true, request: created }, { status: 201 });
  } catch (error) {
    console.error('[FTF DATA REQUEST ERROR]:', error);
    return NextResponse.json({ error: 'Failed to submit data request.' }, { status: 500 });
  }
}
