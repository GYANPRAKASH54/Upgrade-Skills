import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { FTF_SLUG } from '@/lib/ftf/constants';
import { getCompetitionPhase, getOrSeedFTFCompetition } from '@/lib/ftf/service';
import DashboardClient from './DashboardClient';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

export const revalidate = 0;

export const metadata = {
  title: 'Participant Dashboard — Frame the Fashion 2027',
};

export default async function FTFDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect(`/auth/signin?callbackUrl=/dashboard/competitions/${FTF_SLUG}`);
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
      payments: { orderBy: { createdAt: 'desc' } },
      certificates: { where: { revoked: false }, orderBy: { issuedAt: 'desc' } },
      trophyOrders: { orderBy: { createdAt: 'desc' } },
      awards: { where: { published: true } },
      dataRequests: { orderBy: { createdAt: 'desc' } },
    },
  });

  return (
    <>
      <section className={styles.pageBanner}>
        <div className={styles.container}>
          <Link
            href={`/competitions/${FTF_SLUG}`}
            style={{ color: '#e5d2a3', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', textDecoration: 'none' }}
          >
            ← Competition Home
          </Link>
          <h1 className={styles.heroTitle} style={{ fontSize: 'clamp(30px, 4.5vw, 46px)', marginTop: '14px' }}>
            Participant Dashboard
          </h1>
          <p className={styles.leadLight}>
            Frame the Fashion 2027 · Manage your entry, photographs, optional keepsake package, certificates &amp; trophy tracking.
          </p>
        </div>
      </section>

      <section className={styles.section} style={{ paddingTop: '44px' }}>
        <div className={styles.container}>
          {!registration ? (
            <div className={styles.panel} style={{ textAlign: 'center', padding: '56px 24px' }}>
              <h2 className={styles.panelTitle}>Not Registered Yet</h2>
              <p className={styles.lead} style={{ maxWidth: '500px', margin: '8px auto 24px' }}>
                Register free to receive your unique ID and start submitting up to {competition.maxSubmissions} fashion
                photographs.
              </p>
              <Link href={`/competitions/${FTF_SLUG}/register`} className={styles.btnGold}>
                Register for Free
              </Link>
            </div>
          ) : (
            <DashboardClient
              initialRegistration={JSON.parse(JSON.stringify(registration))}
              competition={{
                id: competition.id,
                packagePrice: competition.packagePrice,
                packageTaxIncluded: competition.packageTaxIncluded,
                maxSubmissions: competition.maxSubmissions,
                submissionDeadline: competition.submissionDeadline?.toISOString() || null,
                certificateDate: competition.certificateDate?.toISOString() || null,
                resultDate: competition.resultDate?.toISOString() || null,
              }}
              phase={phase}
            />
          )}
        </div>
      </section>
    </>
  );
}
