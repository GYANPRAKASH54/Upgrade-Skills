import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { FTF_SLUG } from '@/lib/ftf/constants';
import { getCompetitionPhase, getOrSeedFTFCompetition } from '@/lib/ftf/service';
import SubmitClient from './SubmitClient';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

export const revalidate = 0;

export const metadata = {
  title: 'Submit Photographs — Frame the Fashion 2027',
};

export default async function FTFSubmitPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect(`/auth/signin?callbackUrl=/dashboard/competitions/${FTF_SLUG}/submit`);
  }

  const competition = await getOrSeedFTFCompetition();
  const phase = getCompetitionPhase(competition);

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

  return (
    <>
      <section className={styles.pageBanner}>
        <div className={styles.container}>
          <Link
            href={`/dashboard/competitions/${FTF_SLUG}`}
            style={{ color: '#e5d2a3', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', textDecoration: 'none' }}
          >
            ← Back to Participant Dashboard
          </Link>
          <h1 className={styles.heroTitle} style={{ fontSize: 'clamp(30px, 4.5vw, 46px)', marginTop: '14px' }}>
            Photograph Submissions
          </h1>
          <p className={styles.leadLight}>
            Upload up to {competition.maxSubmissions} original photographs (JPG, JPEG, or PNG · max 15 MB each).
          </p>
        </div>
      </section>

      <section className={styles.section} style={{ paddingTop: '44px' }}>
        <div className={styles.container}>
          {!registration ? (
            <div className={styles.panel} style={{ textAlign: 'center', padding: '56px 24px' }}>
              <h2 className={styles.panelTitle}>Registration Required</h2>
              <p className={styles.lead} style={{ margin: '10px auto 24px' }}>
                Please complete your free competition registration before uploading photographs.
              </p>
              <Link href={`/competitions/${FTF_SLUG}/register`} className={styles.btnGold}>
                Register for Free
              </Link>
            </div>
          ) : (
            <SubmitClient
              initialSubmissions={JSON.parse(JSON.stringify(registration.submissions))}
              category={registration.category}
              maxSubmissions={competition.maxSubmissions}
              canEdit={phase.submissionOpen || registration.submissionReopened}
              deadline={competition.submissionDeadline?.toISOString() || null}
              submissionReopened={registration.submissionReopened}
            />
          )}
        </div>
      </section>
    </>
  );
}
