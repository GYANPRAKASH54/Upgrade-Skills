-- Additive, non-destructive PostgreSQL migration for "Frame the Fashion 2027"
-- Preserves all existing UpGradeSkills & InnoTechXperience tables and records.

-- 1. Extend Competition table (all columns nullable or safely defaulted)
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "slug" TEXT;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "tagline" TEXT;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "organizer" TEXT DEFAULT 'UpGradeSkills';
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "eventType" TEXT;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "bannerImage" TEXT;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "isFlagship" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "registrationStartDate" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "registrationEndDate" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "submissionDeadline" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "evaluationStartDate" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "evaluationEndDate" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "resultDate" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "certificateDate" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "trophyDispatchDate" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "packagePrice" INTEGER NOT NULL DEFAULT 499;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "packageTaxIncluded" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "maxSubmissions" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "minAge" INTEGER NOT NULL DEFAULT 16;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "resultsPublished" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "resultsApprovedBy" TEXT;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "resultsApprovedAt" TIMESTAMP(3);
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "contactEmail" TEXT DEFAULT 'competitions@upgradeskills.co.in';
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Competition" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS "Competition_slug_key" ON "Competition"("slug");

-- 2. Atomic ID sequence table
CREATE TABLE IF NOT EXISTS "CompetitionSequence" (
    "key" TEXT NOT NULL,
    "lastValue" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionSequence_pkey" PRIMARY KEY ("key")
);

-- 3. Registrations
CREATE TABLE IF NOT EXISTS "CompetitionRegistration" (
    "id" TEXT NOT NULL,
    "registrationNumber" TEXT NOT NULL,
    "anonymousCode" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3) NOT NULL,
    "isMinor" BOOLEAN NOT NULL DEFAULT false,
    "parentGuardianName" TEXT,
    "parentGuardianPhone" TEXT,
    "parentGuardianEmail" TEXT,
    "parentalConsentAccepted" BOOLEAN NOT NULL DEFAULT false,
    "college" TEXT,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "instagramHandle" TEXT,
    "packageType" TEXT NOT NULL DEFAULT 'FREE',
    "registrationStatus" TEXT NOT NULL DEFAULT 'REGISTERED',
    "paymentStatus" TEXT NOT NULL DEFAULT 'NOT_REQUIRED',
    "termsAccepted" BOOLEAN NOT NULL DEFAULT false,
    "privacyConsent" BOOLEAN NOT NULL DEFAULT false,
    "marketingConsent" BOOLEAN NOT NULL DEFAULT false,
    "photoPublicationConsent" BOOLEAN NOT NULL DEFAULT false,
    "refundPolicyAccepted" BOOLEAN NOT NULL DEFAULT false,
    "submissionReopened" BOOLEAN NOT NULL DEFAULT false,
    "deliveryAddress" TEXT,
    "deliveryPostalCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionRegistration_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionRegistration_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitionRegistration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionRegistration_registrationNumber_key" ON "CompetitionRegistration"("registrationNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionRegistration_anonymousCode_key" ON "CompetitionRegistration"("anonymousCode");
CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionRegistration_competitionId_userId_key" ON "CompetitionRegistration"("competitionId", "userId");
CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionRegistration_competitionId_email_key" ON "CompetitionRegistration"("competitionId", "email");
CREATE INDEX IF NOT EXISTS "CompetitionRegistration_competitionId_category_idx" ON "CompetitionRegistration"("competitionId", "category");
CREATE INDEX IF NOT EXISTS "CompetitionRegistration_competitionId_state_idx" ON "CompetitionRegistration"("competitionId", "state");
CREATE INDEX IF NOT EXISTS "CompetitionRegistration_competitionId_packageType_idx" ON "CompetitionRegistration"("competitionId", "packageType");
CREATE INDEX IF NOT EXISTS "CompetitionRegistration_competitionId_paymentStatus_idx" ON "CompetitionRegistration"("competitionId", "paymentStatus");

-- 4. Photograph submissions (URL + key only, no binaries in PostgreSQL)
CREATE TABLE IF NOT EXISTS "CompetitionSubmission" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "imageStorageKey" TEXT NOT NULL,
    "originalFilename" TEXT,
    "mimeType" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cameraDetails" TEXT NOT NULL,
    "aiDisclosure" TEXT NOT NULL,
    "aiDisclosureNote" TEXT,
    "originalityConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "submissionStatus" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "rejectionReason" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "averageScore" DOUBLE PRECISION,
    "judgingCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionSubmission_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionSubmission_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "CompetitionRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CompetitionSubmission_registrationId_idx" ON "CompetitionSubmission"("registrationId");
CREATE INDEX IF NOT EXISTS "CompetitionSubmission_competitionId_category_submissionStatus_idx" ON "CompetitionSubmission"("competitionId", "category", "submissionStatus");

-- 5. Payments
CREATE TABLE IF NOT EXISTS "CompetitionPayment" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "taxTreatment" TEXT NOT NULL DEFAULT 'INCLUSIVE_OF_APPLICABLE_TAXES',
    "razorpayOrderId" TEXT NOT NULL,
    "razorpayPaymentId" TEXT,
    "razorpaySignature" TEXT,
    "paymentStatus" TEXT NOT NULL DEFAULT 'CREATED',
    "signatureVerified" BOOLEAN NOT NULL DEFAULT false,
    "receiptNumber" TEXT NOT NULL,
    "failureReason" TEXT,
    "refundId" TEXT,
    "refundAmount" INTEGER,
    "refundReason" TEXT,
    "refundedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "rawMeta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionPayment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionPayment_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "CompetitionRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionPayment_razorpayOrderId_key" ON "CompetitionPayment"("razorpayOrderId");
CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionPayment_razorpayPaymentId_key" ON "CompetitionPayment"("razorpayPaymentId");
CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionPayment_receiptNumber_key" ON "CompetitionPayment"("receiptNumber");
CREATE INDEX IF NOT EXISTS "CompetitionPayment_registrationId_idx" ON "CompetitionPayment"("registrationId");
CREATE INDEX IF NOT EXISTS "CompetitionPayment_paymentStatus_idx" ON "CompetitionPayment"("paymentStatus");

-- 6. Webhook idempotency table
CREATE TABLE IF NOT EXISTS "CompetitionWebhookEvent" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "razorpayOrderId" TEXT,
    "razorpayPaymentId" TEXT,
    "processed" BOOLEAN NOT NULL DEFAULT true,
    "payloadHash" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionWebhookEvent_eventId_key" ON "CompetitionWebhookEvent"("eventId");

-- 7. Blind judging evaluations
CREATE TABLE IF NOT EXISTS "CompetitionJudging" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "judgeId" TEXT NOT NULL,
    "creativityScore" DOUBLE PRECISION NOT NULL,
    "compositionScore" DOUBLE PRECISION NOT NULL,
    "lightingScore" DOUBLE PRECISION NOT NULL,
    "stylingScore" DOUBLE PRECISION NOT NULL,
    "storytellingScore" DOUBLE PRECISION NOT NULL,
    "totalScore" DOUBLE PRECISION NOT NULL,
    "comments" TEXT,
    "tieBreakNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionJudging_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionJudging_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "CompetitionSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitionJudging_judgeId_fkey" FOREIGN KEY ("judgeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionJudging_submissionId_judgeId_key" ON "CompetitionJudging"("submissionId", "judgeId");
CREATE INDEX IF NOT EXISTS "CompetitionJudging_submissionId_idx" ON "CompetitionJudging"("submissionId");
CREATE INDEX IF NOT EXISTS "CompetitionJudging_judgeId_idx" ON "CompetitionJudging"("judgeId");

-- 8. Awards
CREATE TABLE IF NOT EXISTS "CompetitionAward" (
    "id" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "submissionId" TEXT,
    "awardType" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "awardTitle" TEXT NOT NULL,
    "certificateId" TEXT,
    "trophyStatus" TEXT NOT NULL DEFAULT 'NOT_INITIATED',
    "published" BOOLEAN NOT NULL DEFAULT false,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionAward_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionAward_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitionAward_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "CompetitionRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitionAward_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "CompetitionSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionAward_competitionId_registrationId_key" ON "CompetitionAward"("competitionId", "registrationId");
CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionAward_competitionId_position_key" ON "CompetitionAward"("competitionId", "position");
CREATE INDEX IF NOT EXISTS "CompetitionAward_competitionId_published_idx" ON "CompetitionAward"("competitionId", "published");

-- 9. Certificates
CREATE TABLE IF NOT EXISTS "CompetitionCertificate" (
    "id" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "certificateNumber" TEXT NOT NULL,
    "certificateType" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "awardLabel" TEXT,
    "category" TEXT NOT NULL,
    "pdfUrl" TEXT NOT NULL,
    "verificationCode" TEXT NOT NULL,
    "signatoryName" TEXT NOT NULL DEFAULT 'Competition Director',
    "signatoryTitle" TEXT NOT NULL DEFAULT 'Authorised Signatory, UpGradeSkills',
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked" BOOLEAN NOT NULL DEFAULT false,
    "revokedReason" TEXT,
    CONSTRAINT "CompetitionCertificate_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionCertificate_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitionCertificate_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "CompetitionRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionCertificate_certificateNumber_key" ON "CompetitionCertificate"("certificateNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionCertificate_verificationCode_key" ON "CompetitionCertificate"("verificationCode");
CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionCertificate_registrationId_certificateType_key" ON "CompetitionCertificate"("registrationId", "certificateType");
CREATE INDEX IF NOT EXISTS "CompetitionCertificate_competitionId_idx" ON "CompetitionCertificate"("competitionId");

-- 10. Trophy Orders
CREATE TABLE IF NOT EXISTS "CompetitionTrophyOrder" (
    "id" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "trophyType" TEXT NOT NULL,
    "participantName" TEXT NOT NULL,
    "personalizationText" TEXT,
    "deliveryAddress" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postalCode" TEXT,
    "phone" TEXT,
    "courierCompany" TEXT,
    "trackingNumber" TEXT,
    "orderStatus" TEXT NOT NULL DEFAULT 'ADDRESS_PENDING',
    "notes" TEXT,
    "dispatchDate" TIMESTAMP(3),
    "deliveredDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionTrophyOrder_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionTrophyOrder_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitionTrophyOrder_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "CompetitionRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionTrophyOrder_registrationId_trophyType_key" ON "CompetitionTrophyOrder"("registrationId", "trophyType");
CREATE INDEX IF NOT EXISTS "CompetitionTrophyOrder_competitionId_orderStatus_idx" ON "CompetitionTrophyOrder"("competitionId", "orderStatus");

-- 11. Announcements
CREATE TABLE IF NOT EXISTS "CompetitionAnnouncement" (
    "id" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionAnnouncement_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionAnnouncement_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompetitionAnnouncement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CompetitionAnnouncement_competitionId_isPublished_idx" ON "CompetitionAnnouncement"("competitionId", "isPublished");

-- 12. Notification logs
CREATE TABLE IF NOT EXISTS "CompetitionNotificationLog" (
    "id" TEXT NOT NULL,
    "competitionId" TEXT NOT NULL,
    "registrationId" TEXT,
    "recipientEmail" TEXT NOT NULL,
    "notificationType" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "dedupeKey" TEXT,
    "status" TEXT NOT NULL,
    "providerMessageId" TEXT,
    "errorMessage" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionNotificationLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionNotificationLog_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "CompetitionRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "CompetitionNotificationLog_dedupeKey_key" ON "CompetitionNotificationLog"("dedupeKey");
CREATE INDEX IF NOT EXISTS "CompetitionNotificationLog_competitionId_notificationType_idx" ON "CompetitionNotificationLog"("competitionId", "notificationType");
CREATE INDEX IF NOT EXISTS "CompetitionNotificationLog_registrationId_idx" ON "CompetitionNotificationLog"("registrationId");

-- 13. Privacy / Data Removal Requests
CREATE TABLE IF NOT EXISTS "CompetitionDataRequest" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestType" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompetitionDataRequest_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CompetitionDataRequest_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "CompetitionRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "CompetitionDataRequest_registrationId_idx" ON "CompetitionDataRequest"("registrationId");
CREATE INDEX IF NOT EXISTS "CompetitionDataRequest_status_idx" ON "CompetitionDataRequest"("status");
