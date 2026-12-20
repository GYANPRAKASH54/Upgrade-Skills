import Link from 'next/link';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { FTF_SLUG } from '@/lib/ftf/constants';
import { getCompetitionPhase, getOrSeedFTFCompetition } from '@/lib/ftf/service';
import RegisterClient from './RegisterClient';
import styles from '../Editorial.module.css';

export const revalidate = 0;

export const metadata = {
  title: 'Register',
  description: 'Register free for Frame the Fashion 2027, UpGradeSkills’ national online fashion photography competition.',
};

export default async function FTFRegisterPage({ searchParams }) {
  const sp = await searchParams;
  const session = await getServerSession(authOptions);
  const competition = await getOrSeedFTFCompetition();
  const phase = getCompetitionPhase(competition);

  let existingRegistration = null;
  if (session?.user?.id) {
    existingRegistration = await prisma.competitionRegistration.findUnique({
      where: {
        competitionId_userId: {
          competitionId: competition.id,
          userId: session.user.id,
        },
      },
      select: {
        id: true,
        registrationNumber: true,
        packageType: true,
        paymentStatus: true,
        category: true,
      },
    });
  }

  return (
    <>
      <section className={styles.pageBanner}>
        <div className={styles.containerNarrow}>
          <Link
            href={`/competitions/${FTF_SLUG}`}
            style={{ color: '#e5d2a3', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', textDecoration: 'none' }}
          >
            ← Back to Frame the Fashion 2027
          </Link>
          <h1 className={styles.heroTitle} style={{ fontSize: 'clamp(30px, 4.5vw, 48px)', marginTop: '14px' }}>
            Competition Registration
          </h1>
          <p className={styles.leadLight}>
            Free participation with optional ₹{competition.packagePrice} Recognition Package. Unique ID issued
            immediately upon registration.
          </p>
        </div>
      </section>

      <section className={styles.section} style={{ paddingTop: '48px' }}>
        <div className={styles.containerNarrow}>
          <RegisterClient
            isAuthenticated={Boolean(session?.user?.id)}
            user={session?.user ? { name: session.user.name, email: session.user.email } : null}
            existingRegistration={existingRegistration}
            phase={phase}
            competition={{
              id: competition.id,
              packagePrice: competition.packagePrice,
              packageTaxIncluded: competition.packageTaxIncluded,
              minAge: competition.minAge,
              registrationStartDate: competition.registrationStartDate?.toISOString() || null,
              registrationEndDate: competition.registrationEndDate?.toISOString() || null,
            }}
            defaultPackage={sp?.package === 'RECOGNITION_499' ? 'RECOGNITION_499' : 'FREE'}
          />
        </div>
      </section>
    </>
  );
}
