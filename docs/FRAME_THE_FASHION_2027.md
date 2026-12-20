# Frame the Fashion 2027 — Integration & Deployment Guide

## Overview
"Frame the Fashion 2027" is integrated into UpGradeSkills as a full-stack national online fashion photography competition using existing NextAuth v4, Prisma 7 + PostgreSQL (Supabase), Razorpay, Cloudinary, Resend, and AuditLog infrastructure. All existing UpGradeSkills LMS and InnoTechXperience features remain intact.

## Routes Added

### Public
- `/competitions/frame-the-fashion-2027` — Luxury editorial landing page (12 sections, dynamic IST dates from DB)
- `/competitions/frame-the-fashion-2027/register` — Registration form with age>=16 check, minor parental consent, separate marketing/photo consent, and unique ID generation (`UGS-FTF-2027-000001`)
- `/competitions/frame-the-fashion-2027/results` — Public winners & Top 10 finalists (hidden until admin approves & publishes; respects photo publication consent)
- `/competitions/frame-the-fashion-2027/rules` — Terms, Competition Rules, Copyright Policy, Refund & Cancellation Policy, Privacy Policy, and Minor Consent
- `/verify-certificate/[certificateId]` — Public QR & Certificate ID database verification page

### Authenticated Participant
- `/dashboard/competitions/frame-the-fashion-2027` — Participant dashboard (ID, package, Razorpay ₹499 checkout, payment receipts, submission status, certificate PDF downloads, trophy tracking, profile/address editor, data/photo removal requests)
- `/dashboard/competitions/frame-the-fashion-2027/submit` — Up to 3 photo uploads (JPG/JPEG/PNG, max 15 MB each) via signed Cloudinary direct upload + server-side asset verification

### Authorised Roles Only
- `/jury/competitions/frame-the-fashion-2027` (`JURY` or `ADMIN`) — Blind judging console (participant PII and payment status completely omitted) with 100-point rubric
- `/admin/competitions/frame-the-fashion-2027` (`ADMIN`) — Full operations console (KPIs, category/state analytics, filters, CSV exports, submission moderation, reopen deadline toggle, Razorpay sync/refund, tie-break leaderboard, award assignment, results publication, bulk certificate issuance, trophy courier/tracking fulfilment, event date/rule settings, jury role management, privacy requests, audit trail)

## API Endpoints
- `GET /api/competitions/frame-the-fashion-2027`
- `GET / POST / PATCH /api/competitions/frame-the-fashion-2027/register`
- `POST /api/competitions/frame-the-fashion-2027/submissions/sign`
- `GET / POST / PATCH / DELETE /api/competitions/frame-the-fashion-2027/submissions`
- `POST /api/competitions/frame-the-fashion-2027/payments`
- `GET /api/competitions/frame-the-fashion-2027/results`
- `POST /api/competitions/frame-the-fashion-2027/data-request`
- `GET /api/competitions/frame-the-fashion-2027/certificates/[certificateNumber]/pdf`
- `GET /api/certificates/verify/[certificateId]`
- `GET / POST /api/admin/competitions/frame-the-fashion-2027`
- `GET /api/admin/competitions/frame-the-fashion-2027/export?type=registrations|evaluations`
- `GET / POST /api/jury/competitions/frame-the-fashion-2027`
- `POST /api/webhooks/razorpay` (extended cleanly with `CompetitionWebhookEvent` idempotency and fail-closed signature check)

## Environment Variables Required

| Variable | Required | Status / Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (Supabase) |
| `NEXTAUTH_URL` | Yes | Canonical base URL (e.g. `https://upgradeskills.co.in`) used in email & QR verification links |
| `NEXTAUTH_SECRET` | Yes | JWT signing secret for NextAuth sessions |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | Existing Google OAuth sign-in |
| `CLOUDINARY_CLOUD_NAME` | Yes (uploads) | Cloudinary cloud name for competition photograph object storage |
| `CLOUDINARY_API_KEY` | Yes (uploads) | Cloudinary API key (signed direct uploads & Admin API asset verification) |
| `CLOUDINARY_API_SECRET` | Yes (uploads) | Cloudinary API secret (server-only, never exposed to client) |
| `RAZORPAY_KEY_ID` | Yes (₹499 pkg) | Razorpay public key ID |
| `RAZORPAY_KEY_SECRET` | Yes (₹499 pkg) | Razorpay secret (server-only order creation, signature check & refunds) |
| `RAZORPAY_WEBHOOK_SECRET` | **Yes (production)** | **Add this to `.env` & Vercel!** Webhook HMAC-SHA256 verification fails closed (HTTP 503) if missing |
| `RESEND_API_KEY` | Optional | Automated emails via Resend (falls back cleanly to server log simulation if unset) |
| `EMAIL_FROM` | Optional | Sender address (defaults to `Upgrade Skills <team@upgradeskills.co.in>`) |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional | Distributed rate limiting (falls back to in-memory limiter if unset) |

## Database Migration & Deployment Steps

1. Back up the production PostgreSQL database.
2. Apply the additive SQL migration (safe: uses `ADD COLUMN IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS`, does not touch existing LMS or InnoTechXperience rows):
   ```bash
   psql "$DATABASE_URL" -f prisma/migrations/20261220000000_frame_the_fashion_2027/migration.sql
   ```
3. Generate Prisma Client and build:
   ```bash
   npx prisma generate
   npm run build
   ```
4. Set `RAZORPAY_WEBHOOK_SECRET` in hosting environment variables and configure Razorpay Dashboard webhook URL:
   - URL: `https://upgradeskills.co.in/api/webhooks/razorpay`
   - Events: `payment.captured`, `order.paid`, `payment.failed`, `refund.processed`
5. First visit to `/competitions/frame-the-fashion-2027` (or admin console) automatically seeds the flagship `frame-the-fashion-2027` record with initial IST dates without overwriting future admin edits.
6. Sign in as an `ADMIN` user, open `/admin/competitions/frame-the-fashion-2027`, review dates, assign `JURY` accounts, and verify live payment mode keys before opening registrations.
