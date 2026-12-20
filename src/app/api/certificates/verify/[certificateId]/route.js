import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { FTF_CATEGORY_MAP, formatISTDate } from '@/lib/ftf/constants';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const { certificateId } = await params;
    const cleanId = decodeURIComponent(certificateId || '').trim().toUpperCase();

    if (!cleanId) {
      return NextResponse.json({ error: 'Certificate ID is required.' }, { status: 400 });
    }

    const certificate = await prisma.competitionCertificate.findFirst({
      where: {
        OR: [{ certificateNumber: cleanId }, { verificationCode: cleanId }],
      },
      include: {
        competition: {
          select: { title: true, organizer: true, slug: true },
        },
        registration: {
          select: { registrationNumber: true, city: true, state: true },
        },
      },
    });

    if (!certificate) {
      return NextResponse.json({ valid: false, error: 'Certificate ID not found in our registry.' }, { status: 404 });
    }

    return NextResponse.json({
      valid: !certificate.revoked,
      revoked: certificate.revoked,
      revokedReason: certificate.revoked ? certificate.revokedReason : null,
      certificate: {
        certificateNumber: certificate.certificateNumber,
        verificationCode: certificate.verificationCode,
        certificateType: certificate.certificateType,
        awardLabel: certificate.awardLabel,
        recipientName: certificate.recipientName,
        category: FTF_CATEGORY_MAP[certificate.category]?.title || certificate.category,
        competitionTitle: certificate.competition.title,
        organizer: certificate.competition.organizer || 'UpGradeSkills',
        registrationNumber: certificate.registration.registrationNumber,
        location: `${certificate.registration.city}, ${certificate.registration.state}`,
        issuedAt: certificate.issuedAt,
        issuedAtFormatted: formatISTDate(certificate.issuedAt),
        signatoryName: certificate.signatoryName,
        signatoryTitle: certificate.signatoryTitle,
      },
    });
  } catch (error) {
    console.error('[CERT VERIFY API ERROR]:', error);
    return NextResponse.json({ error: 'Unable to verify certificate right now.' }, { status: 500 });
  }
}
