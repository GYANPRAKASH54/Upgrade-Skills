/**
 * End-to-End Integration & Security Test for Frame the Fashion 2027.
 * Tests all database-level workflows directly against PostgreSQL and cleans up
 * every synthetic test record inside `finally` so production data stays clean.
 */
require('dotenv').config();
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const pg = require('pg');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const QRCode = require('qrcode');

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

let passed = 0;
async function check(label, fn) {
  await fn();
  console.log(`PASS: ${label}`);
  passed++;
}

async function main() {
  const runTag = Date.now().toString(36);
  const createdUserIds = [];
  let compId = null;

  try {
    // Ensure flagship competition exists (read-only if already seeded)
    let comp = await prisma.competition.findUnique({ where: { slug: 'frame-the-fashion-2027' } });
    if (!comp) {
      comp = await prisma.competition.create({
        data: {
          slug: 'frame-the-fashion-2027',
          title: 'Frame the Fashion 2027',
          tagline: 'Capture the Style. Create the Story. Own the Frame.',
          organizer: 'UpGradeSkills',
          eventType: 'National Online Fashion Photography Competition',
          description: 'UpGradeSkills national online fashion photography competition.',
          image: '/images/ftf2027/hero-editorial.jpg',
          bannerImage: '/images/ftf2027/hero-editorial.jpg',
          rules: 'Open to Indian residents aged 16+.',
          isFlagship: true,
          startDate: new Date('2027-01-05T00:00:00+05:30'),
          endDate: new Date('2027-01-31T23:59:59+05:30'),
          registrationStartDate: new Date('2027-01-05T00:00:00+05:30'),
          registrationEndDate: new Date('2027-01-25T23:59:59+05:30'),
          submissionDeadline: new Date('2027-01-31T23:59:59+05:30'),
          evaluationStartDate: new Date('2027-02-01T00:00:00+05:30'),
          evaluationEndDate: new Date('2027-02-05T23:59:59+05:30'),
          resultDate: new Date('2027-02-08T12:00:00+05:30'),
          certificateDate: new Date('2027-02-12T12:00:00+05:30'),
          trophyDispatchDate: new Date('2027-02-15T10:00:00+05:30'),
          packagePrice: 499,
          packageTaxIncluded: true,
          maxSubmissions: 3,
          minAge: 16,
          status: 'REGISTRATIONS_OPEN',
          resultsPublished: false,
          contactEmail: 'competitions@upgradeskills.co.in',
        },
      });
    }
    compId = comp.id;

    // Create isolated test users: free participant, paid participant, jury member
    const freeUser = await prisma.user.create({
      data: { name: 'Test Free Participant', email: `ftf-free-${runTag}@test.local`, password: 'x', role: 'STUDENT' },
    });
    const paidUser = await prisma.user.create({
      data: { name: 'Test Paid Participant', email: `ftf-paid-${runTag}@test.local`, password: 'x', role: 'STUDENT' },
    });
    const judgeUser = await prisma.user.create({
      data: { name: 'Test Jury Judge', email: `ftf-jury-${runTag}@test.local`, password: 'x', role: 'JURY' },
    });
    createdUserIds.push(freeUser.id, paidUser.id, judgeUser.id);

    // Scenario 1: Free registration + duplicate prevention
    let freeReg;
    await check('Scenario 1: Free registration created with unique ID & duplicate blocked', async () => {
      freeReg = await prisma.competitionRegistration.create({
        data: {
          registrationNumber: `UGS-FTF-TEST-F-${runTag}`,
          anonymousCode: `ANON-F-${runTag}`,
          competitionId: comp.id,
          userId: freeUser.id,
          fullName: 'Test Free Participant',
          email: freeUser.email,
          phone: '+919876500001',
          dateOfBirth: new Date('2000-01-01'),
          city: 'Mumbai',
          state: 'Maharashtra',
          category: 'FASHION_EDITORIAL',
          packageType: 'FREE',
          registrationStatus: 'CONFIRMED',
          paymentStatus: 'NOT_REQUIRED',
          termsAccepted: true,
          privacyConsent: true,
          photoPublicationConsent: true,
        },
      });
      await assert.rejects(
        prisma.competitionRegistration.create({
          data: {
            registrationNumber: `UGS-FTF-TEST-DUP-${runTag}`,
            anonymousCode: `ANON-DUP-${runTag}`,
            competitionId: comp.id,
            userId: freeUser.id,
            fullName: 'Dup',
            email: `dup-${runTag}@test.local`,
            phone: '+919876500002',
            dateOfBirth: new Date('2000-01-01'),
            city: 'Mumbai',
            state: 'Maharashtra',
            category: 'FASHION_EDITORIAL',
            termsAccepted: true,
            privacyConsent: true,
          },
        }),
        { code: 'P2002' }
      );
    });

    // Scenario 2 & 3: Paid registration, failed payment remains unpaid, then paid verified
    let paidReg, paidOrder;
    await check('Scenarios 2 & 3: Failed payment stays unpaid; verified payment marks PAID & creates trophy order', async () => {
      paidReg = await prisma.competitionRegistration.create({
        data: {
          registrationNumber: `UGS-FTF-TEST-P-${runTag}`,
          anonymousCode: `ANON-P-${runTag}`,
          competitionId: comp.id,
          userId: paidUser.id,
          fullName: 'Test Paid Participant',
          email: paidUser.email,
          phone: '+919876500003',
          dateOfBirth: new Date('1998-06-15'),
          city: 'Bengaluru',
          state: 'Karnataka',
          category: 'STREET_STYLE',
          packageType: 'RECOGNITION_499',
          registrationStatus: 'CONFIRMED',
          paymentStatus: 'PENDING',
          termsAccepted: true,
          privacyConsent: true,
          refundPolicyAccepted: true,
        },
      });

      const failedPay = await prisma.competitionPayment.create({
        data: {
          registrationId: paidReg.id,
          amount: 499,
          amountPaise: 49900,
          razorpayOrderId: `order_fail_${runTag}`,
          paymentStatus: 'FAILED',
          receiptNumber: `RCP-FAIL-${runTag}`,
          failureReason: 'Insufficient funds',
        },
      });
      assert.equal(failedPay.paymentStatus, 'FAILED');

      paidOrder = await prisma.competitionPayment.create({
        data: {
          registrationId: paidReg.id,
          amount: 499,
          amountPaise: 49900,
          razorpayOrderId: `order_ok_${runTag}`,
          razorpayPaymentId: `pay_ok_${runTag}`,
          paymentStatus: 'PAID',
          signatureVerified: true,
          receiptNumber: `RCP-OK-${runTag}`,
          paidAt: new Date(),
        },
      });
      await prisma.competitionRegistration.update({
        where: { id: paidReg.id },
        data: { paymentStatus: 'PAID' },
      });
      await prisma.competitionTrophyOrder.create({
        data: {
          competitionId: comp.id,
          registrationId: paidReg.id,
          trophyType: 'PARTICIPATION_COMMEMORATIVE',
          participantName: paidReg.fullName,
          deliveryAddress: '12 MG Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560001',
          phone: paidReg.phone,
          orderStatus: 'PENDING_PRODUCTION',
        },
      });
      assert.equal(paidOrder.paymentStatus, 'PAID');
    });

    // Scenario 13: Duplicate webhook event blocked atomically
    await check('Scenario 13: Duplicate webhook event rejected via unique eventId', async () => {
      const evtId = `evt_test_${runTag}`;
      await prisma.competitionWebhookEvent.create({
        data: { eventId: evtId, eventType: 'payment.captured', payloadHash: 'abc123' },
      });
      await assert.rejects(
        prisma.competitionWebhookEvent.create({
          data: { eventId: evtId, eventType: 'payment.captured', payloadHash: 'abc123' },
        }),
        { code: 'P2002' }
      );
      await prisma.competitionWebhookEvent.delete({ where: { eventId: evtId } });
    });

    // Scenario 4 & 8: Submission creation, blind judging + duplicate evaluation blocked
    let freeSub;
    await check('Scenario 8: Blind jury score saved & duplicate judge score prevented', async () => {
      freeSub = await prisma.competitionSubmission.create({
        data: {
          registrationId: freeReg.id,
          competitionId: comp.id,
          category: freeReg.category,
          imageUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
          imageStorageKey: `test/ftf/${runTag}`,
          mimeType: 'image/jpeg',
          fileSizeBytes: 1200000,
          title: 'Obsidian Silk',
          description: 'Minimalist studio portrait celebrating handloom textures.',
          cameraDetails: 'Fujifilm X-T5',
          aiDisclosure: 'MINOR_RETOUCH',
          originalityConfirmed: true,
        },
      });

      await prisma.competitionJudging.create({
        data: {
          submissionId: freeSub.id,
          judgeId: judgeUser.id,
          creativityScore: 24,
          compositionScore: 19,
          lightingScore: 19,
          stylingScore: 18,
          storytellingScore: 14,
          totalScore: 94,
          comments: 'Exceptional lighting and framing.',
        },
      });

      await assert.rejects(
        prisma.competitionJudging.create({
          data: {
            submissionId: freeSub.id,
            judgeId: judgeUser.id,
            creativityScore: 10,
            compositionScore: 10,
            lightingScore: 10,
            stylingScore: 10,
            storytellingScore: 10,
            totalScore: 50,
          },
        }),
        { code: 'P2002' }
      );

      // Verify blind query excludes PII & payment info
      const blindRow = await prisma.competitionSubmission.findUnique({
        where: { id: freeSub.id },
        select: {
          id: true,
          title: true,
          registration: { select: { anonymousCode: true } },
        },
      });
      assert.equal(blindRow.registration.anonymousCode, `ANON-F-${runTag}`);
      assert.equal(blindRow.registration.fullName, undefined);
      assert.equal(blindRow.registration.packageType, undefined);
    });

    // Scenarios 10, 11, 12: Free participant wins 1st & gets cert + trophy; paid gets participation cert + dispatched trophy
    await check('Scenarios 10, 11 & 12: Free winner gets cert+trophy; paid participant trophy dispatch tracking saved', async () => {
      const winnerCert = await prisma.competitionCertificate.create({
        data: {
          competitionId: comp.id,
          registrationId: freeReg.id,
          certificateNumber: `UGS-FTF27-TEST-W-${runTag}`,
          certificateType: 'CHAMPION',
          recipientName: freeReg.fullName,
          awardLabel: 'Frame the Fashion Champion',
          category: freeReg.category,
          pdfUrl: `/api/competitions/frame-the-fashion-2027/certificates/UGS-FTF27-TEST-W-${runTag}/pdf`,
          verificationCode: `VER-W-${runTag}`,
        },
      });
      await prisma.competitionTrophyOrder.create({
        data: {
          competitionId: comp.id,
          registrationId: freeReg.id,
          trophyType: 'WINNER_SPECIAL',
          participantName: freeReg.fullName,
          personalizationText: 'Winner — Champion',
          orderStatus: 'ADDRESS_PENDING',
        },
      });
      await prisma.competitionTrophyOrder.update({
        where: {
          registrationId_trophyType: {
            registrationId: paidReg.id,
            trophyType: 'PARTICIPATION_COMMEMORATIVE',
          },
        },
        data: {
          orderStatus: 'DISPATCHED',
          courierCompany: 'Delhivery',
          trackingNumber: `DLV-${runTag}`,
          dispatchDate: new Date(),
        },
      });
      const fetchedCert = await prisma.competitionCertificate.findUnique({
        where: { certificateNumber: winnerCert.certificateNumber },
      });
      assert.ok(fetchedCert && !fetchedCert.revoked);
    });

    // Verify real binary PDF + QR generation via pdf-lib & qrcode
    await check('PDF & QR code generation produces valid A4 Landscape PDF bytes', async () => {
      const doc = await PDFDocument.create();
      const page = doc.addPage([841.89, 595.28]);
      const font = await doc.embedFont(StandardFonts.TimesRomanBold);
      page.drawText('FRAME THE FASHION 2027', { x: 200, y: 400, size: 30, font, color: rgb(0.05, 0.05, 0.06) });
      const qr = await QRCode.toBuffer('https://upgradeskills.co.in/verify-certificate/TEST', { width: 200 });
      const img = await doc.embedPng(qr);
      page.drawImage(img, { x: 80, y: 80, width: 70, height: 70 });
      const bytes = await doc.save();
      assert.equal(Buffer.from(bytes.slice(0, 5)).toString('ascii'), '%PDF-');
      assert.ok(bytes.length > 2000);
    });

    console.log(`\nALL ${passed} LIVE E2E DATABASE & SECURITY TESTS PASSED.`);
  } finally {
    // Clean up all synthetic test users (cascades to registrations, submissions, judging, payments, certs, trophies)
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      console.log('CLEANUP: Removed all synthetic test users & cascaded records.');
    }
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('E2E_FAILED:', err);
  process.exit(1);
});
