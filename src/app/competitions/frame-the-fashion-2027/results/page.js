import Link from 'next/link';
import { Award, Clock, Sparkles } from 'lucide-react';
import { prisma } from '@/lib/db';
import { FTF_CATEGORY_MAP, FTF_SLUG, formatISTDate } from '@/lib/ftf/constants';
import { getOrSeedFTFCompetition } from '@/lib/ftf/service';
import styles from '../Editorial.module.css';

export const revalidate = 0;

export const metadata = {
  title: 'Official Results & Finalists',
  description: 'Top 3 Winners and Top 10 Finalists of Frame the Fashion 2027 by UpGradeSkills.',
};

export default async function FTFResultsPage() {
  const competition = await getOrSeedFTFCompetition();

  const awards = competition.resultsPublished
    ? await prisma.competitionAward.findMany({
        where: { competitionId: competition.id, published: true },
        orderBy: { position: 'asc' },
        include: {
          registration: {
            select: {
              fullName: true,
              city: true,
              state: true,
              category: true,
              photoPublicationConsent: true,
            },
          },
          submission: {
            select: { title: true, imageUrl: true, cameraDetails: true },
          },
        },
      })
    : [];

  const winners = awards.filter((a) => a.position <= 3);
  const finalists = awards.filter((a) => a.position > 3 && a.position <= 10);

  return (
    <>
      <section className={styles.pageBanner}>
        <div className={styles.container}>
          <Link
            href={`/competitions/${FTF_SLUG}`}
            style={{ color: '#e5d2a3', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', textDecoration: 'none' }}
          >
            ← Back to Competition
          </Link>
          <h1 className={styles.heroTitle} style={{ fontSize: 'clamp(32px, 4.5vw, 52px)', marginTop: '14px' }}>
            Winners &amp; Finalists
          </h1>
          <p className={styles.leadLight}>
            Top 3 National Winners and Top 10 Finalists selected via impartial, blind jury evaluation.
          </p>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.container}>
          {!competition.resultsPublished ? (
            <div className={styles.panel} style={{ textAlign: 'center', padding: '64px 28px' }}>
              <Clock size={38} color="#c5a059" style={{ marginBottom: '16px' }} />
              <h2 className={styles.panelTitle}>Results Pending Official Publication</h2>
              <p className={styles.lead} style={{ maxWidth: '560px', margin: '10px auto 24px' }}>
                Scheduled Winner Announcement:{' '}
                <strong>{formatISTDate(competition.resultDate)}</strong>. Individual scores and award placements
                remain confidential until officially approved and published by the organiser.
              </p>
              <Link href={`/competitions/${FTF_SLUG}`} className={styles.btnDark}>
                Return to Competition
              </Link>
            </div>
          ) : (
            <>
              <div className={styles.sectionHeader}>
                <span className={styles.kicker}>Top 3 National Honours</span>
                <h2 className={styles.h2}>Official Champions</h2>
              </div>

              {winners.length === 0 ? (
                <div className={styles.alertGold}>No winner entries have been assigned yet.</div>
              ) : (
                <div className={styles.categoryGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', marginBottom: '64px' }}>
                  {winners.map((w) => (
                    <article
                      key={w.id}
                      className={w.position === 1 ? styles.packageCardHighlight : styles.categoryCard}
                      style={{ padding: 0, overflow: 'hidden' }}
                    >
                      <div className={styles.categoryImgWrap}>
                        {w.submission && w.registration.photoPublicationConsent ? (
                          <img
                            src={w.submission.imageUrl}
                            alt={w.submission.title}
                            className={styles.categoryImg}
                          />
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#e5d2a3', fontSize: '12px', letterSpacing: '0.14em', textTransform: 'uppercase', padding: '24px', textAlign: 'center' }}>
                            Photo withheld per participant publication preference
                          </div>
                        )}
                      </div>
                      <div style={{ padding: '24px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                          <Award size={18} color="#c5a059" />
                          <span className={styles.kicker} style={{ margin: 0, color: '#c5a059' }}>
                            {w.awardTitle}
                          </span>
                        </div>
                        <h3 className={styles.categoryTitle} style={{ color: w.position === 1 ? '#fff' : '#0a0a0b' }}>
                          {w.registration.fullName}
                        </h3>
                        <p style={{ fontSize: '13.5px', color: w.position === 1 ? 'rgba(255,255,255,0.75)' : '#66635c', margin: '6px 0' }}>
                          {w.registration.city}, {w.registration.state} ·{' '}
                          {FTF_CATEGORY_MAP[w.registration.category]?.title || w.registration.category}
                        </p>
                        {w.submission && (
                          <p style={{ fontSize: '13px', fontStyle: 'italic', color: w.position === 1 ? '#e5d2a3' : '#8b6d2e', margin: '8px 0 0' }}>
                            &ldquo;{w.submission.title}&rdquo;
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {finalists.length > 0 && (
                <>
                  <div className={styles.sectionHeader}>
                    <span className={styles.kicker}>Certificate of Merit</span>
                    <h2 className={styles.h2}>Top 10 Finalists</h2>
                  </div>
                  <div className={styles.categoryGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
                    {finalists.map((f) => (
                      <article key={f.id} className={styles.categoryCard}>
                        {f.submission && f.registration.photoPublicationConsent && (
                          <div className={styles.categoryImgWrap}>
                            <img src={f.submission.imageUrl} alt={f.submission.title} className={styles.categoryImg} />
                          </div>
                        )}
                        <div className={styles.categoryBody}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', color: '#8b6d2e', fontWeight: 700 }}>
                            <Sparkles size={13} /> Position #{f.position}
                          </div>
                          <h3 className={styles.categoryTitle} style={{ fontSize: '21px' }}>{f.registration.fullName}</h3>
                          <p className={styles.categoryDesc}>
                            {f.registration.city}, {f.registration.state} ·{' '}
                            {FTF_CATEGORY_MAP[f.registration.category]?.shortTitle || f.registration.category}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
