import Link from 'next/link';
import { FTF_SLUG } from '@/lib/ftf/constants';
import { getOrSeedFTFCompetition } from '@/lib/ftf/service';
import styles from '../Editorial.module.css';

export const revalidate = 0;

export const metadata = {
  title: 'Rules, Terms & Legal Policies',
  description: 'Terms and Conditions, Privacy Policy, Refund Policy, Copyright Policy, and Minor Consent for Frame the Fashion 2027.',
};

export default async function FTFRulesPage() {
  const competition = await getOrSeedFTFCompetition();
  const rulesLines = (competition.rules || '').split('\n').filter((l) => l.trim());

  return (
    <>
      <section className={styles.pageBanner}>
        <div className={styles.containerNarrow}>
          <Link
            href={`/competitions/${FTF_SLUG}`}
            style={{ color: '#e5d2a3', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', textDecoration: 'none' }}
          >
            ← Back to Competition
          </Link>
          <h1 className={styles.heroTitle} style={{ fontSize: 'clamp(30px, 4.5vw, 46px)', marginTop: '14px' }}>
            Rules, Terms &amp; Policies
          </h1>
          <p className={styles.leadLight}>
            Transparency guidelines governing Frame the Fashion 2027, organised by UpGradeSkills.
          </p>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.containerNarrow} style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          <div className={styles.panel} id="rules">
            <span className={styles.kicker}>01 · Official Rules</span>
            <h2 className={styles.panelTitle}>Competition Rules &amp; Terms</h2>
            <ul style={{ paddingLeft: '20px', lineHeight: 1.8, fontSize: '14.5px', color: '#2b2a27' }}>
              {rulesLines.map((line, i) => (
                <li key={i} style={{ marginBottom: '8px' }}>{line}</li>
              ))}
            </ul>
          </div>

          <div className={styles.panel} id="copyright">
            <span className={styles.kicker}>02 · Ownership</span>
            <h2 className={styles.panelTitle}>Image Ownership &amp; Copyright Policy</h2>
            <p className={styles.lead} style={{ fontSize: '14.5px' }}>
              Participants retain <strong>100% copyright and intellectual property ownership</strong> of every
              photograph submitted. By uploading, you confirm that you created the image and hold any required model,
              stylist, or location releases. UpGradeSkills may display submitted or winning photographs publicly on
              its website galleries, winner announcements, or social channels <strong>only</strong> where you have
              granted explicit Photo Publication Consent.
            </p>
          </div>

          <div className={styles.panel} id="refund">
            <span className={styles.kicker}>03 · Payments</span>
            <h2 className={styles.panelTitle}>Refund &amp; Cancellation Policy</h2>
            <p className={styles.lead} style={{ fontSize: '14.5px' }}>
              Competition registration is free (₹0). The optional ₹{competition.packagePrice} Recognition Package
              covers a personalised digital participation certificate and one physical commemorative trophy delivered
              within India ({competition.packageTaxIncluded ? 'inclusive of applicable taxes' : 'taxes shown before payment'}).
              Refunds are issued for duplicate payments, confirmed technical payment failures, or cancellation requests
              sent to <strong>{competition.contactEmail}</strong> before trophy production begins. Once personalised
              trophy manufacturing or courier dispatch has started, cancellations are not eligible for refund.
            </p>
          </div>

          <div className={styles.panel} id="privacy">
            <span className={styles.kicker}>04 · Data Protection</span>
            <h2 className={styles.panelTitle}>Privacy Policy &amp; Data Removal Rights</h2>
            <p className={styles.lead} style={{ fontSize: '14.5px', marginBottom: '12px' }}>
              We collect only the information necessary to administer registrations, verify eligibility, communicate
              competition updates, issue certificates, and deliver trophies. Phone numbers, email addresses, home
              addresses, and private submission data are <strong>never publicly exposed</strong>. Marketing consent is
              collected strictly as a separate optional checkbox.
            </p>
            <p className={styles.lead} style={{ fontSize: '14.5px' }}>
              Participants may request removal of their personal data or photographs at any time from their{' '}
              <Link href={`/dashboard/competitions/${FTF_SLUG}`} style={{ color: '#8b6d2e', fontWeight: 600 }}>
                Participant Dashboard
              </Link>{' '}
              or by emailing {competition.contactEmail}, subject to legal, payment, and competition-record retention
              requirements.
            </p>
          </div>

          <div className={styles.panel} id="minors">
            <span className={styles.kicker}>05 · Youth Safety</span>
            <h2 className={styles.panelTitle}>Parental Consent for Minors (Ages 16–17)</h2>
            <p className={styles.lead} style={{ fontSize: '14.5px' }}>
              Participants under 18 years of age (minimum age: {competition.minAge}) must supply parent or legal
              guardian contact information and affirmative consent before completing registration. Guardian details
              are stored privately and used exclusively for competition safety and consent verification.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
