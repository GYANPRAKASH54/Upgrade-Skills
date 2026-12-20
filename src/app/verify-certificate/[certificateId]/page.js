import Link from 'next/link';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { prisma } from '@/lib/db';
import { FTF_CATEGORY_MAP, FTF_SLUG, formatISTDate } from '@/lib/ftf/constants';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

export const revalidate = 0;

export const metadata = {
  title: 'Certificate Verification — UpGradeSkills',
  description: 'Verify the authenticity of a Frame the Fashion 2027 digital certificate issued by UpGradeSkills.',
};

export default async function VerifyCertificateDetailPage({ params }) {
  const { certificateId } = await params;
  const cleanId = decodeURIComponent(certificateId || '').trim().toUpperCase();

  const certificate = await prisma.competitionCertificate.findFirst({
    where: {
      OR: [{ certificateNumber: cleanId }, { verificationCode: cleanId }],
    },
    include: {
      competition: { select: { title: true, organizer: true, slug: true } },
      registration: { select: { registrationNumber: true, city: true, state: true } },
    },
  });

  return (
    <>
      <section className={styles.pageBanner}>
        <div className={styles.containerNarrow}>
          <span className={styles.kickerLight}>UpGradeSkills Credential Registry</span>
          <h1 className={styles.heroTitle} style={{ fontSize: 'clamp(28px, 4vw, 44px)', marginTop: '8px' }}>
            Certificate Verification
          </h1>
          <p className={styles.leadLight}>Checking ID: <strong style={{ color: '#e5d2a3' }}>{cleanId}</strong></p>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.containerNarrow}>
          {!certificate ? (
            <div className={styles.panel} style={{ textAlign: 'center', padding: '56px 28px' }}>
              <ShieldAlert size={48} color="#991b1b" style={{ marginBottom: '14px' }} />
              <h2 className={styles.panelTitle}>Certificate Not Found</h2>
              <p className={styles.lead} style={{ margin: '10px auto 24px', maxWidth: '480px' }}>
                No matching certificate was found in the UpGradeSkills database for <strong>{cleanId}</strong>. Please
                check the certificate ID or scan the original QR code again.
              </p>
              <Link href={`/competitions/${FTF_SLUG}`} className={styles.btnDark}>
                Visit Competition Page
              </Link>
            </div>
          ) : certificate.revoked ? (
            <div className={styles.panel} style={{ textAlign: 'center', padding: '56px 28px' }}>
              <ShieldAlert size={48} color="#991b1b" style={{ marginBottom: '14px' }} />
              <h2 className={styles.panelTitle}>Certificate Revoked</h2>
              <p className={styles.lead} style={{ margin: '10px auto 24px', maxWidth: '480px' }}>
                Certificate <strong>{certificate.certificateNumber}</strong> has been revoked.
                {certificate.revokedReason ? ` Reason: ${certificate.revokedReason}` : ''}
              </p>
            </div>
          ) : (
            <div className={styles.panel} style={{ border: '1px solid #c5a059', padding: '42px 32px' }}>
              <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                <ShieldCheck size={52} color="#166534" style={{ marginBottom: '10px' }} />
                <div className={styles.kicker} style={{ color: '#166534' }}>Authentic &amp; Verified</div>
                <h2 className={styles.h2} style={{ fontSize: '32px' }}>{certificate.recipientName}</h2>
                <span className={styles.pillGold}>
                  {certificate.awardLabel || certificate.certificateType}
                </span>
              </div>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <tbody>
                    <tr><th>Certificate ID</th><td><strong>{certificate.certificateNumber}</strong></td></tr>
                    <tr><th>Verification Code</th><td style={{ fontFamily: 'monospace' }}>{certificate.verificationCode}</td></tr>
                    <tr><th>Competition</th><td>{certificate.competition.title}</td></tr>
                    <tr><th>Organiser</th><td>{certificate.competition.organizer || 'UpGradeSkills'}</td></tr>
                    <tr><th>Category</th><td>{FTF_CATEGORY_MAP[certificate.category]?.title || certificate.category}</td></tr>
                    <tr><th>Registration ID</th><td>{certificate.registration.registrationNumber}</td></tr>
                    <tr><th>City / State</th><td>{certificate.registration.city}, {certificate.registration.state}</td></tr>
                    <tr><th>Issue Date</th><td>{formatISTDate(certificate.issuedAt)}</td></tr>
                    <tr><th>Authorised Signatory</th><td>{certificate.signatoryName} — {certificate.signatoryTitle}</td></tr>
                  </tbody>
                </table>
              </div>

              <p style={{ fontSize: '12px', color: '#66635c', marginTop: '18px', textAlign: 'center' }}>
                Issued independently by UpGradeSkills for Frame the Fashion 2027. This certificate verifies
                competition participation or award recognition only and does not claim university accreditation or
                government recognition.
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
