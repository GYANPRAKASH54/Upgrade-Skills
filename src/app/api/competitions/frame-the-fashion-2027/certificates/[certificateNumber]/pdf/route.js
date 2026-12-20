import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/ftf/authz';
import { generateCertificatePdfBytes } from '@/lib/ftf/certificates';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: 'Please sign in to download your certificate.' }, { status: 401 });
    }

    const { certificateNumber } = await params;
    const cleanNum = decodeURIComponent(certificateNumber || '').trim().toUpperCase();

    const certificate = await prisma.competitionCertificate.findUnique({
      where: { certificateNumber: cleanNum },
      include: {
        registration: {
          select: { userId: true },
        },
      },
    });

    if (!certificate || certificate.revoked) {
      return NextResponse.json({ error: 'Certificate not found or revoked.' }, { status: 404 });
    }

    // Only owner or admin may download PDF directly
    if (certificate.registration.userId !== session.user.id && session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const pdfBytes = await generateCertificatePdfBytes(certificate);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${certificate.certificateNumber}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('[FTF CERT PDF ERROR]:', error);
    return NextResponse.json({ error: 'Failed to generate certificate PDF.' }, { status: 500 });
  }
}
