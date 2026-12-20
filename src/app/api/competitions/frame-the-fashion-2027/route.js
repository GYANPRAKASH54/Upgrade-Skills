import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { FTF_CATEGORIES, FTF_FAQS, FTF_JUDGING_CRITERIA } from '@/lib/ftf/constants';
import { getCompetitionPhase, getOrSeedFTFCompetition } from '@/lib/ftf/service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const competition = await getOrSeedFTFCompetition();
    const phase = getCompetitionPhase(competition);

    const [announcements, totalRegistrations, totalSubmissions] = await Promise.all([
      prisma.competitionAnnouncement.findMany({
        where: { competitionId: competition.id, isPublished: true },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, title: true, message: true, createdAt: true },
      }),
      prisma.competitionRegistration.count({
        where: {
          competitionId: competition.id,
          registrationStatus: { notIn: ['WITHDRAWN', 'DISQUALIFIED'] },
        },
      }),
      prisma.competitionSubmission.count({
        where: {
          competitionId: competition.id,
          submissionStatus: { not: 'REJECTED' },
        },
      }),
    ]);

    return NextResponse.json({
      competition: {
        id: competition.id,
        slug: competition.slug,
        title: competition.title,
        tagline: competition.tagline,
        organizer: competition.organizer,
        eventType: competition.eventType,
        description: competition.description,
        bannerImage: competition.bannerImage,
        rules: competition.rules,
        status: competition.status,
        packagePrice: competition.packagePrice,
        packageTaxIncluded: competition.packageTaxIncluded,
        maxSubmissions: competition.maxSubmissions,
        minAge: competition.minAge,
        contactEmail: competition.contactEmail,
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
      stats: {
        totalRegistrations,
        totalSubmissions,
      },
      categories: FTF_CATEGORIES,
      judgingCriteria: FTF_JUDGING_CRITERIA,
      faqs: FTF_FAQS,
      announcements,
    });
  } catch (error) {
    console.error('[FTF PUBLIC GET ERROR]:', error);
    return NextResponse.json({ error: 'Unable to load competition details.' }, { status: 500 });
  }
}
