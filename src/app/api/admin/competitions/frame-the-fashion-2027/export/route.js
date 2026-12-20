import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/ftf/authz';
import { FTF_CATEGORY_MAP, sanitizeCsvCell } from '@/lib/ftf/constants';
import { computeAdminLeaderboard, getOrSeedFTFCompetition } from '@/lib/ftf/service';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'registrations';
    const competition = await getOrSeedFTFCompetition();

    if (type === 'evaluations') {
      const rows = await computeAdminLeaderboard(competition.id);
      const header = [
        'Rank',
        'Registration ID',
        'Anonymous Code',
        'Participant Name',
        'City',
        'State',
        'Category',
        'Package',
        'Best Submission Title',
        'Best Score (100)',
        'Judges Count',
        'Avg Creativity (25)',
        'Avg Storytelling (15)',
        'Tied',
        'Award',
      ].join(',');

      const lines = rows.map((r) =>
        [
          r.rank,
          r.registrationNumber,
          r.anonymousCode,
          r.fullName,
          r.city,
          r.state,
          FTF_CATEGORY_MAP[r.category]?.title || r.category,
          r.packageType,
          r.bestSubmission?.title || '',
          r.bestScore ?? '',
          r.judgingCount,
          r.avgCreativity,
          r.avgStorytelling,
          r.isTied ? 'YES' : 'NO',
          r.currentAward?.awardTitle || '',
        ]
          .map(sanitizeCsvCell)
          .join(',')
      );

      return new NextResponse([header, ...lines].join('\r\n'), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="ftf-2027-evaluations.csv"',
          'Cache-Control': 'private, no-store',
        },
      });
    }

    // Default: registrations CSV
    const regs = await prisma.competitionRegistration.findMany({
      where: { competitionId: competition.id },
      orderBy: { createdAt: 'asc' },
      include: {
        _count: { select: { submissions: true } },
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    const header = [
      'Registration ID',
      'Full Name',
      'Email',
      'Phone',
      'City',
      'State',
      'College / Organisation',
      'Category',
      'Instagram',
      'Package',
      'Payment Status',
      'Amount (INR)',
      'Receipt Number',
      'Submissions Count',
      'Minor',
      'Photo Consent',
      'Marketing Consent',
      'Registered At',
    ].join(',');

    const lines = regs.map((r) =>
      [
        r.registrationNumber,
        r.fullName,
        r.email,
        r.phone,
        r.city,
        r.state,
        r.college || '',
        FTF_CATEGORY_MAP[r.category]?.title || r.category,
        r.instagramHandle || '',
        r.packageType,
        r.paymentStatus,
        r.payments[0]?.amount ?? 0,
        r.payments[0]?.receiptNumber || '',
        r._count.submissions,
        r.isMinor ? 'YES' : 'NO',
        r.photoPublicationConsent ? 'YES' : 'NO',
        r.marketingConsent ? 'YES' : 'NO',
        r.createdAt.toISOString(),
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );

    return new NextResponse([header, ...lines].join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="ftf-2027-registrations.csv"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('[FTF EXPORT ERROR]:', error);
    return NextResponse.json({ error: 'Export failed.' }, { status: 500 });
  }
}
