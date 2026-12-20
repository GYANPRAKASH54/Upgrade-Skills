import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { FTF_SLUG } from '@/lib/ftf/constants';
import { computeAdminLeaderboard, getOrSeedFTFCompetition } from '@/lib/ftf/service';
import AdminFTFClient from './AdminFTFClient';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

export const revalidate = 0;

export const metadata = {
  title: 'Admin — Frame the Fashion 2027',
};

export default async function AdminFTFPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    redirect(`/auth/signin?callbackUrl=/admin/competitions/${FTF_SLUG}`);
  }

  const competition = await getOrSeedFTFCompetition();

  const [
    registrations,
    submissions,
    payments,
    announcements,
    certificates,
    trophyOrders,
    awards,
    dataRequests,
    auditLogs,
    juryUsers,
    leaderboard,
  ] = await Promise.all([
    prisma.competitionRegistration.findMany({
      where: { competitionId: competition.id },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { submissions: true } },
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    }),
    prisma.competitionSubmission.findMany({
      where: { competitionId: competition.id },
      orderBy: { createdAt: 'desc' },
      include: {
        registration: {
          select: {
            id: true,
            registrationNumber: true,
            anonymousCode: true,
            fullName: true,
            email: true,
            city: true,
            state: true,
            category: true,
            packageType: true,
          },
        },
      },
    }),
    prisma.competitionPayment.findMany({
      where: { registration: { competitionId: competition.id } },
      orderBy: { createdAt: 'desc' },
      include: {
        registration: { select: { registrationNumber: true, fullName: true, email: true } },
      },
    }),
    prisma.competitionAnnouncement.findMany({
      where: { competitionId: competition.id },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.competitionCertificate.findMany({
      where: { competitionId: competition.id },
      orderBy: { issuedAt: 'desc' },
    }),
    prisma.competitionTrophyOrder.findMany({
      where: { competitionId: competition.id },
      orderBy: { createdAt: 'desc' },
      include: {
        registration: { select: { registrationNumber: true, email: true, packageType: true, paymentStatus: true } },
      },
    }),
    prisma.competitionAward.findMany({
      where: { competitionId: competition.id },
      orderBy: { position: 'asc' },
    }),
    prisma.competitionDataRequest.findMany({
      where: { registration: { competitionId: competition.id } },
      orderBy: { createdAt: 'desc' },
      include: {
        registration: { select: { registrationNumber: true, fullName: true, email: true } },
      },
    }),
    prisma.auditLog.findMany({
      where: { action: { startsWith: 'FTF_' } },
      orderBy: { timestamp: 'desc' },
      take: 100,
    }),
    prisma.user.findMany({
      where: { role: { in: ['JURY', 'ADMIN'] } },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: 'asc' },
    }),
    computeAdminLeaderboard(competition.id),
  ]);

  const byCategory = {};
  const byState = {};
  let freeRegistrations = 0;
  let paidRegistrations = 0;
  for (const r of registrations) {
    byCategory[r.category] = (byCategory[r.category] || 0) + 1;
    byState[r.state] = (byState[r.state] || 0) + 1;
    if (r.packageType === 'RECOGNITION_499' && r.paymentStatus === 'PAID') paidRegistrations++;
    else if (r.packageType === 'FREE') freeRegistrations++;
  }

  const initialData = JSON.parse(
    JSON.stringify({
      competition,
      stats: {
        totalRegistrations: registrations.length,
        freeRegistrations,
        paidRegistrations,
        totalRevenue: payments.filter((p) => p.paymentStatus === 'PAID').reduce((acc, p) => acc + p.amount, 0),
        totalSubmissions: submissions.length,
        pendingPayments: payments.filter((p) => p.paymentStatus === 'CREATED' || p.paymentStatus === 'PENDING').length,
        successfulPayments: payments.filter((p) => p.paymentStatus === 'PAID').length,
        pendingTrophies: trophyOrders.filter((t) => t.orderStatus !== 'DELIVERED').length,
        certificatesIssued: certificates.filter((c) => !c.revoked).length,
        byCategory,
        byState,
      },
      registrations,
      submissions,
      payments,
      announcements,
      certificates,
      trophyOrders,
      awards,
      dataRequests,
      auditLogs,
      juryUsers,
      leaderboard,
    })
  );

  return (
    <>
      <section className={styles.pageBanner}>
        <div className={styles.container}>
          <Link href="/admin" style={{ color: '#e5d2a3', fontSize: '11px', letterSpacing: '0.16em', textTransform: 'uppercase', textDecoration: 'none' }}>
            ← Back to Main Admin Panel
          </Link>
          <h1 className={styles.heroTitle} style={{ fontSize: 'clamp(28px, 4vw, 44px)', marginTop: '14px' }}>
            Frame the Fashion 2027 — Admin Console
          </h1>
          <p className={styles.leadLight}>
            Full competition operations, moderation, payment reconciliation, awards, certificates &amp; trophy fulfilment.
          </p>
        </div>
      </section>

      <section className={styles.section} style={{ paddingTop: '36px' }}>
        <div className={styles.container}>
          <AdminFTFClient initialData={initialData} />
        </div>
      </section>
    </>
  );
}
