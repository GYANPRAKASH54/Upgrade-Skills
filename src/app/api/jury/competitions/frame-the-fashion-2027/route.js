import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { requireJuryOrAdmin } from '@/lib/ftf/authz';
import { getOrSeedFTFCompetition, recomputeSubmissionScore } from '@/lib/ftf/service';
import { validateJudgingScores } from '@/lib/ftf/validation';

export const dynamic = 'force-dynamic';

/**
 * Blind Judging API: participant PII and payment/package info are NEVER returned to jury members.
 */
export async function GET(request) {
  try {
    const session = await requireJuryOrAdmin();
    if (!session) {
      return NextResponse.json({ error: 'Forbidden. Authorised jury access required.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') || '';
    const competition = await getOrSeedFTFCompetition();

    const where = {
      competitionId: competition.id,
      submissionStatus: { in: ['SUBMITTED', 'APPROVED'] },
    };
    if (category) where.category = category;

    const submissions = await prisma.competitionSubmission.findMany({
      where,
      orderBy: [{ category: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        category: true,
        imageUrl: true,
        title: true,
        description: true,
        cameraDetails: true,
        aiDisclosure: true,
        aiDisclosureNote: true,
        submissionStatus: true,
        createdAt: true,
        registration: {
          // STRICT BLINDNESS: Only anonymised entry code! NO name, email, phone, college, instagram, packageType, paymentStatus!
          select: {
            anonymousCode: true,
          },
        },
        judgings: {
          where: { judgeId: session.user.id },
          select: {
            id: true,
            creativityScore: true,
            compositionScore: true,
            lightingScore: true,
            stylingScore: true,
            storytellingScore: true,
            totalScore: true,
            comments: true,
            tieBreakNote: true,
            updatedAt: true,
          },
        },
      },
    });

    const sanitized = submissions.map((s) => ({
      id: s.id,
      anonymousCode: s.registration.anonymousCode,
      category: s.category,
      imageUrl: s.imageUrl,
      title: s.title,
      description: s.description,
      cameraDetails: s.cameraDetails,
      aiDisclosure: s.aiDisclosure,
      aiDisclosureNote: s.aiDisclosureNote,
      submissionStatus: s.submissionStatus,
      myScore: s.judgings[0] || null,
    }));

    return NextResponse.json({
      competition: {
        id: competition.id,
        title: competition.title,
        status: competition.status,
        resultsPublished: competition.resultsPublished,
        evaluationStartDate: competition.evaluationStartDate,
        evaluationEndDate: competition.evaluationEndDate,
      },
      stats: {
        totalEligible: sanitized.length,
        scoredByMe: sanitized.filter((s) => s.myScore !== null).length,
      },
      submissions: sanitized,
    });
  } catch (error) {
    console.error('[FTF JURY GET ERROR]:', error);
    return NextResponse.json({ error: 'Failed to load jury entries.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireJuryOrAdmin();
    if (!session) {
      return NextResponse.json({ error: 'Forbidden. Authorised jury access required.' }, { status: 403 });
    }

    const body = await request.json();
    const { submissionId } = body;
    if (!submissionId) {
      return NextResponse.json({ error: 'Submission ID is required.' }, { status: 400 });
    }

    const competition = await getOrSeedFTFCompetition();
    if (competition.resultsPublished && session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Evaluations are locked after official results are published.' }, { status: 400 });
    }

    const submission = await prisma.competitionSubmission.findUnique({
      where: { id: submissionId },
      select: { id: true, competitionId: true, submissionStatus: true, registration: { select: { anonymousCode: true } } },
    });

    if (!submission || submission.competitionId !== competition.id || submission.submissionStatus === 'REJECTED') {
      return NextResponse.json({ error: 'Eligible submission not found.' }, { status: 404 });
    }

    const validation = validateJudgingScores(body);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'Please check score ranges.', fieldErrors: validation.errors },
        { status: 400 }
      );
    }

    const scoreRecord = await prisma.competitionJudging.upsert({
      where: {
        submissionId_judgeId: {
          submissionId,
          judgeId: session.user.id,
        },
      },
      update: validation.data,
      create: {
        submissionId,
        judgeId: session.user.id,
        ...validation.data,
      },
    });

    await recomputeSubmissionScore(submissionId);

    await createAuditLog({
      userId: session.user.id,
      userEmail: session.user.email,
      action: 'FTF_JURY_SCORE_SAVED',
      details: {
        submissionId,
        anonymousCode: submission.registration.anonymousCode,
        totalScore: scoreRecord.totalScore,
      },
    });

    return NextResponse.json({ success: true, score: scoreRecord });
  } catch (error) {
    console.error('[FTF JURY POST ERROR]:', error);
    return NextResponse.json({ error: 'Failed to save evaluation.' }, { status: 500 });
  }
}
