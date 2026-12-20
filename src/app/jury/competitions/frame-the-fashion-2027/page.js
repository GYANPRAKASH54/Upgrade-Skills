import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { FTF_SLUG } from '@/lib/ftf/constants';
import { getOrSeedFTFCompetition } from '@/lib/ftf/service';
import JuryFTFClient from './JuryFTFClient';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

export const revalidate = 0;

export const metadata = {
  title: 'Jury Dashboard — Frame the Fashion 2027',
};

export default async function FTFJuryPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || !['JURY', 'ADMIN'].includes(session.user.role)) {
    redirect(`/auth/signin?callbackUrl=/jury/competitions/${FTF_SLUG}`);
  }

  const competition = await getOrSeedFTFCompetition();
  const submissions = await prisma.competitionSubmission.findMany({
    where: {
      competitionId: competition.id,
      submissionStatus: { in: ['SUBMITTED', 'APPROVED'] },
    },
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
      registration: {
        select: { anonymousCode: true }, // STRICT BLIND JUDGING
      },
      judgings: {
        where: { judgeId: session.user.id },
        select: {
          creativityScore: true,
          compositionScore: true,
          lightingScore: true,
          stylingScore: true,
          storytellingScore: true,
          totalScore: true,
          comments: true,
          tieBreakNote: true,
        },
      },
    },
  });

  const blindList = submissions.map((s) => ({
    id: s.id,
    anonymousCode: s.registration.anonymousCode,
    category: s.category,
    imageUrl: s.imageUrl,
    title: s.title,
    description: s.description,
    cameraDetails: s.cameraDetails,
    aiDisclosure: s.aiDisclosure,
    aiDisclosureNote: s.aiDisclosureNote,
    myScore: s.judgings[0] || null,
  }));

  return (
    <>
      <section className={styles.pageBanner}>
        <div className={styles.container}>
          <Link
            href={`/competitions/${FTF_SLUG}`}
            style={{ color: '#e5d2a3', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', textDecoration: 'none' }}
          >
            ← Frame the Fashion 2027
          </Link>
          <h1 className={styles.heroTitle} style={{ fontSize: 'clamp(30px, 4.5vw, 46px)', marginTop: '14px' }}>
            Jury Evaluation Portal
          </h1>
          <p className={styles.leadLight}>
            Impartial blind scoring across Creativity (25), Composition (20), Lighting (20), Styling (20) &amp; Storytelling (15).
          </p>
        </div>
      </section>

      <section className={styles.section} style={{ paddingTop: '40px' }}>
        <div className={styles.container}>
          <JuryFTFClient
            initialSubmissions={blindList}
            resultsPublished={competition.resultsPublished && session.user.role !== 'ADMIN'}
          />
        </div>
      </section>
    </>
  );
}
