import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { createAuditLog } from '@/lib/audit';
import { requireAuth } from '@/lib/ftf/authz';
import { getCompetitionPhase, getOrSeedFTFCompetition } from '@/lib/ftf/service';
import {
  deleteCloudinaryAsset,
  isCloudinaryConfigured,
  uploadImageBuffer,
  verifyUploadedCloudinaryAsset,
} from '@/lib/ftf/storage';
import { validateImageFileMetadata, validateSubmissionMetadata } from '@/lib/ftf/validation';
import { sendSubmissionConfirmationEmail } from '@/lib/ftf/notifications';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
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
        submissions: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!registration) {
      return NextResponse.json({ error: 'Registration not found.' }, { status: 404 });
    }

    const phase = getCompetitionPhase(competition);
    return NextResponse.json({
      submissions: registration.submissions,
      maxSubmissions: competition.maxSubmissions,
      category: registration.category,
      canEdit: phase.submissionOpen || registration.submissionReopened,
      deadline: competition.submissionDeadline,
      submissionReopened: registration.submissionReopened,
    });
  } catch (error) {
    console.error('[FTF SUBMISSIONS GET ERROR]:', error);
    return NextResponse.json({ error: 'Failed to load submissions.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: 'Cloud object storage (Cloudinary) is not configured.' },
        { status: 503 }
      );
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
        _count: { select: { submissions: true } },
      },
    });

    if (!registration) {
      return NextResponse.json({ error: 'Please register for the competition first.' }, { status: 404 });
    }

    const phase = getCompetitionPhase(competition);
    if (!phase.submissionOpen && !registration.submissionReopened) {
      return NextResponse.json({ error: 'Submissions are locked because the deadline has passed.' }, { status: 400 });
    }

    if (registration._count.submissions >= competition.maxSubmissions) {
      return NextResponse.json(
        { error: `Maximum ${competition.maxSubmissions} photographs allowed per participant.` },
        { status: 400 }
      );
    }

    const contentType = request.headers.get('content-type') || '';
    let metaInput;
    let verifiedAsset;
    let originalFilename = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!file || typeof file === 'string') {
        return NextResponse.json({ error: 'Photograph file is required.' }, { status: 400 });
      }
      originalFilename = file.name || 'photograph.jpg';
      const metaCheck = validateImageFileMetadata({
        filename: originalFilename,
        mimeType: file.type,
        sizeBytes: file.size,
      });
      if (!metaCheck.valid) {
        return NextResponse.json({ error: metaCheck.error }, { status: 400 });
      }

      metaInput = {
        title: formData.get('title'),
        description: formData.get('description'),
        cameraDetails: formData.get('cameraDetails'),
        aiDisclosure: formData.get('aiDisclosure'),
        aiDisclosureNote: formData.get('aiDisclosureNote'),
        originalityConfirmed: formData.get('originalityConfirmed') === 'true',
      };

      const validation = validateSubmissionMetadata(metaInput);
      if (!validation.valid) {
        return NextResponse.json(
          { error: 'Please complete all required photograph fields.', fieldErrors: validation.errors },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      verifiedAsset = await uploadImageBuffer({
        buffer,
        registrationNumber: registration.registrationNumber,
        originalFilename,
      });
      metaInput = validation.data;
    } else {
      const body = await request.json();
      originalFilename = body.originalFilename || null;

      const validation = validateSubmissionMetadata(body);
      if (!validation.valid) {
        return NextResponse.json(
          { error: 'Please complete all required photograph fields.', fieldErrors: validation.errors },
          { status: 400 }
        );
      }
      metaInput = validation.data;

      const expectedPrefix = `upgradeskills/competitions/ftf-2027/${registration.registrationNumber}/`;
      verifiedAsset = await verifyUploadedCloudinaryAsset({
        publicId: body.imageStorageKey,
        expectedFolderPrefix: expectedPrefix,
      });
    }

    // Enforce max 3 inside a transaction to prevent race conditions
    const result = await prisma.$transaction(async (tx) => {
      const count = await tx.competitionSubmission.count({
        where: { registrationId: registration.id },
      });
      if (count >= competition.maxSubmissions) {
        throw new Error(`LIMIT_EXCEEDED`);
      }

      const created = await tx.competitionSubmission.create({
        data: {
          registrationId: registration.id,
          competitionId: competition.id,
          category: registration.category,
          imageUrl: verifiedAsset.imageUrl,
          imageStorageKey: verifiedAsset.imageStorageKey,
          originalFilename,
          mimeType: verifiedAsset.mimeType,
          fileSizeBytes: verifiedAsset.fileSizeBytes,
          width: verifiedAsset.width,
          height: verifiedAsset.height,
          title: metaInput.title,
          description: metaInput.description,
          cameraDetails: metaInput.cameraDetails,
          aiDisclosure: metaInput.aiDisclosure,
          aiDisclosureNote: metaInput.aiDisclosureNote,
          originalityConfirmed: metaInput.originalityConfirmed,
          submissionStatus: 'SUBMITTED',
        },
      });
      return { submission: created, totalCount: count + 1 };
    });

    await createAuditLog({
      userId: session.user.id,
      userEmail: session.user.email,
      action: 'FTF_SUBMISSION_CREATED',
      details: {
        registrationNumber: registration.registrationNumber,
        submissionId: result.submission.id,
        title: result.submission.title,
        aiDisclosure: result.submission.aiDisclosure,
      },
    });

    sendSubmissionConfirmationEmail({
      registration,
      submission: result.submission,
      competition,
      count: result.totalCount,
    }).catch((err) => console.error('[FTF SUB EMAIL ERROR]:', err));

    return NextResponse.json(
      { success: true, submission: result.submission, totalCount: result.totalCount },
      { status: 201 }
    );
  } catch (error) {
    if (error?.message === 'LIMIT_EXCEEDED') {
      return NextResponse.json({ error: 'Maximum submission limit (3 photographs) reached.' }, { status: 400 });
    }
    console.error('[FTF SUBMISSIONS POST ERROR]:', error);
    return NextResponse.json({ error: error.message || 'Failed to save photograph submission.' }, { status: 400 });
  }
}

export async function PATCH(request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const body = await request.json();
    const { submissionId } = body;
    if (!submissionId) {
      return NextResponse.json({ error: 'Submission ID is required.' }, { status: 400 });
    }

    const competition = await getOrSeedFTFCompetition();
    const submission = await prisma.competitionSubmission.findUnique({
      where: { id: submissionId },
      include: { registration: true },
    });

    if (!submission || submission.registration.userId !== session.user.id) {
      return NextResponse.json({ error: 'Submission not found or access denied.' }, { status: 404 });
    }

    const phase = getCompetitionPhase(competition);
    if (!phase.submissionOpen && !submission.registration.submissionReopened) {
      return NextResponse.json({ error: 'Submissions are locked after the deadline.' }, { status: 400 });
    }

    const validation = validateSubmissionMetadata(body);
    if (!validation.valid) {
      return NextResponse.json(
        { error: 'Please fix the highlighted errors.', fieldErrors: validation.errors },
        { status: 400 }
      );
    }

    const updated = await prisma.competitionSubmission.update({
      where: { id: submission.id },
      data: {
        ...validation.data,
        // Reset rejected submissions back to SUBMITTED when revised by participant
        submissionStatus: submission.submissionStatus === 'REJECTED' ? 'SUBMITTED' : submission.submissionStatus,
        rejectionReason: submission.submissionStatus === 'REJECTED' ? null : submission.rejectionReason,
      },
    });

    await createAuditLog({
      userId: session.user.id,
      userEmail: session.user.email,
      action: 'FTF_SUBMISSION_UPDATED',
      details: { submissionId: updated.id, title: updated.title },
    });

    return NextResponse.json({ success: true, submission: updated });
  } catch (error) {
    console.error('[FTF SUBMISSIONS PATCH ERROR]:', error);
    return NextResponse.json({ error: 'Failed to update submission.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Submission ID is required.' }, { status: 400 });
    }

    const competition = await getOrSeedFTFCompetition();
    const submission = await prisma.competitionSubmission.findUnique({
      where: { id },
      include: { registration: true },
    });

    if (!submission || submission.registration.userId !== session.user.id) {
      return NextResponse.json({ error: 'Submission not found or access denied.' }, { status: 404 });
    }

    const phase = getCompetitionPhase(competition);
    if (!phase.submissionOpen && !submission.registration.submissionReopened) {
      return NextResponse.json({ error: 'Submissions are locked after the deadline.' }, { status: 400 });
    }

    await prisma.competitionSubmission.delete({ where: { id: submission.id } });
    deleteCloudinaryAsset(submission.imageStorageKey).catch(() => {});

    await createAuditLog({
      userId: session.user.id,
      userEmail: session.user.email,
      action: 'FTF_SUBMISSION_DELETED',
      details: { submissionId: submission.id, title: submission.title },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[FTF SUBMISSIONS DELETE ERROR]:', error);
    return NextResponse.json({ error: 'Failed to delete submission.' }, { status: 500 });
  }
}
