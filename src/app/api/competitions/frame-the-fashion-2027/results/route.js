import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getOrSeedFTFCompetition } from '@/lib/ftf/service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const competition = await getOrSeedFTFCompetition();

    // Never expose scores or winners publicly before official admin approval & publication
    if (!competition.resultsPublished) {
      return NextResponse.json({
        resultsPublished: false,
        resultDate: competition.resultDate,
        awards: [],
        message: 'Results are pending blind jury evaluation and official administrator approval.',
      });
    }

    const awards = await prisma.competitionAward.findMany({
      where: {
        competitionId: competition.id,
        published: true,
      },
      orderBy: { position: 'asc' },
      include: {
        registration: {
          select: {
            fullName: true,
            city: true,
            state: true,
            category: true,
            photoPublicationConsent: true,
            // Explicitly NEVER select phone, email, address, dateOfBirth, packageType, paymentStatus!
          },
        },
        submission: {
          select: {
            title: true,
            imageUrl: true,
            category: true,
            cameraDetails: true,
          },
        },
      },
    });

    const sanitizedAwards = awards.map((a) => ({
      id: a.id,
      awardType: a.awardType,
      position: a.position,
      awardTitle: a.awardTitle,
      participantName: a.registration.fullName,
      city: a.registration.city,
      state: a.registration.state,
      category: a.registration.category,
      // Respect photo publication consent!
      photoAllowed: a.registration.photoPublicationConsent,
      submission:
        a.submission && a.registration.photoPublicationConsent
          ? {
              title: a.submission.title,
              imageUrl: a.submission.imageUrl,
              cameraDetails: a.submission.cameraDetails,
            }
          : null,
    }));

    return NextResponse.json({
      resultsPublished: true,
      resultsApprovedAt: competition.resultsApprovedAt,
      resultDate: competition.resultDate,
      awards: sanitizedAwards,
    });
  } catch (error) {
    console.error('[FTF RESULTS GET ERROR]:', error);
    return NextResponse.json({ error: 'Unable to load competition results.' }, { status: 500 });
  }
}
