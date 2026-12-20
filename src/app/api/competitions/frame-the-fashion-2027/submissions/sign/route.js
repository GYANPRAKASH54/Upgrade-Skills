import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/ftf/authz';
import { getCompetitionPhase, getOrSeedFTFCompetition } from '@/lib/ftf/service';
import { createSignedUploadParams, isCloudinaryConfigured } from '@/lib/ftf/storage';
import { validateImageFileMetadata } from '@/lib/ftf/validation';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: 'Cloud object storage (Cloudinary) is not configured on the server.' },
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
        _count: {
          select: { submissions: true },
        },
      },
    });

    if (!registration) {
      return NextResponse.json({ error: 'Please complete competition registration first.' }, { status: 404 });
    }

    const phase = getCompetitionPhase(competition);
    if (!phase.submissionOpen && !registration.submissionReopened) {
      return NextResponse.json({ error: 'Submissions are closed because the deadline has passed.' }, { status: 400 });
    }

    if (registration._count.submissions >= competition.maxSubmissions) {
      return NextResponse.json(
        { error: `Maximum submission limit (${competition.maxSubmissions} photographs) reached.` },
        { status: 400 }
      );
    }

    const body = await request.json();
    const check = validateImageFileMetadata({
      filename: body.filename,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
    });

    if (!check.valid) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const signed = createSignedUploadParams(registration.registrationNumber);
    return NextResponse.json({ success: true, upload: signed });
  } catch (error) {
    console.error('[FTF SIGN UPLOAD ERROR]:', error);
    return NextResponse.json({ error: 'Failed to prepare secure upload.' }, { status: 500 });
  }
}
