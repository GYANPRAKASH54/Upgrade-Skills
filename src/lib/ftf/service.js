import crypto from 'crypto';
import { prisma } from '@/lib/db';
import {
  FTF_EVENT_TYPE,
  FTF_INITIAL_DATES,
  FTF_MAX_SUBMISSIONS,
  FTF_MIN_AGE,
  FTF_ORGANIZER,
  FTF_PACKAGE_PRICE_INR,
  FTF_SLUG,
  FTF_TAGLINE,
  FTF_TITLE,
} from './constants';

const FTF_DEFAULT_RULES = [
  'Open to Indian residents aged 16 years and above. Participants aged 16–17 must submit parent/guardian consent.',
  'Each participant selects ONE photography category and may submit up to 3 original photographs within that category.',
  'Accepted image formats: JPG, JPEG, and PNG. Maximum file size: 15 MB per photograph.',
  'Both smartphone and professional cameras (DSLR, mirrorless, film scans, medium format) are eligible.',
  'No watermarks, signatures, borders, or overlaid promotional text on submitted photographs.',
  'Participants must confirm originality and honestly disclose editing or AI assistance. Purely AI-generated images submitted as photographs are disqualified.',
  'Payment of the optional ₹499 Recognition Package NEVER influences judging, finalist selection, or winner announcements.',
  'Free participants remain equally eligible for Top 3 Winner awards, Top 10 Finalist Merit certificates, and special winner trophies.',
  'Participants retain full copyright of their submitted photographs. Public exhibition requires explicit photo publication consent.',
  'Judges evaluate entries blindly using anonymised entry codes across Creativity (25), Composition (20), Lighting (20), Fashion Styling (20), and Storytelling (15).',
].join('\n');

const FTF_DEFAULT_DESCRIPTION =
  'Frame the Fashion 2027 is UpGradeSkills’ national online fashion photography competition celebrating emerging and established Indian photographers, fashion design students, and visual storytellers. Compete pan-India across four curated categories with blind jury evaluation, national recognition, and optional commemorative certificates and trophies.';

/**
 * Ensures the flagship Frame the Fashion 2027 competition record exists.
 * Never overwrites existing admin-configured dates or status.
 */
export async function getOrSeedFTFCompetition() {
  const existing = await prisma.competition.findUnique({
    where: { slug: FTF_SLUG },
  });
  if (existing) return existing;

  return prisma.competition.upsert({
    where: { slug: FTF_SLUG },
    update: {},
    create: {
      slug: FTF_SLUG,
      title: FTF_TITLE,
      tagline: FTF_TAGLINE,
      organizer: FTF_ORGANIZER,
      eventType: FTF_EVENT_TYPE,
      description: FTF_DEFAULT_DESCRIPTION,
      image: '/images/ftf2027/hero-editorial.jpg',
      bannerImage: '/images/ftf2027/hero-editorial.jpg',
      rules: FTF_DEFAULT_RULES,
      isFlagship: true,
      startDate: new Date(FTF_INITIAL_DATES.registrationStartDate),
      endDate: new Date(FTF_INITIAL_DATES.submissionDeadline),
      registrationStartDate: new Date(FTF_INITIAL_DATES.registrationStartDate),
      registrationEndDate: new Date(FTF_INITIAL_DATES.registrationEndDate),
      submissionDeadline: new Date(FTF_INITIAL_DATES.submissionDeadline),
      evaluationStartDate: new Date(FTF_INITIAL_DATES.evaluationStartDate),
      evaluationEndDate: new Date(FTF_INITIAL_DATES.evaluationEndDate),
      resultDate: new Date(FTF_INITIAL_DATES.resultDate),
      certificateDate: new Date(FTF_INITIAL_DATES.certificateDate),
      trophyDispatchDate: new Date(FTF_INITIAL_DATES.trophyDispatchDate),
      packagePrice: FTF_PACKAGE_PRICE_INR,
      packageTaxIncluded: true,
      maxSubmissions: FTF_MAX_SUBMISSIONS,
      minAge: FTF_MIN_AGE,
      status: 'REGISTRATIONS_OPEN',
      resultsPublished: false,
      contactEmail: 'competitions@upgradeskills.co.in',
    },
  });
}

/**
 * Atomically increments a sequence counter and returns a formatted ID.
 */
export async function nextSequenceNumber(key, prefix, digits = 6, tx = prisma) {
  const seq = await tx.competitionSequence.upsert({
    where: { key },
    update: { lastValue: { increment: 1 } },
    create: { key, lastValue: 1 },
  });
  return `${prefix}-${String(seq.lastValue).padStart(digits, '0')}`;
}

export function generateAnonymousCode() {
  return `FTF27-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export function generateVerificationCode() {
  return crypto.randomBytes(12).toString('hex').toUpperCase();
}

/**
 * Computes authoritative deadline/window states from configurable DB dates.
 */
export function getCompetitionPhase(competition, nowInput = new Date()) {
  const now = nowInput instanceof Date ? nowInput : new Date(nowInput);
  const regStart = competition.registrationStartDate || competition.startDate;
  const regEnd = competition.registrationEndDate || competition.endDate;
  const subDeadline = competition.submissionDeadline || competition.endDate;
  const evalStart = competition.evaluationStartDate;
  const evalEnd = competition.evaluationEndDate;
  const resDate = competition.resultDate;

  const isBeforeReg = regStart && now < new Date(regStart);
  const isRegClosedByDate = regEnd && now > new Date(regEnd);
  const isRegClosedByStatus = competition.status === 'REGISTRATIONS_CLOSED' || competition.status === 'EVALUATION' || competition.status === 'RESULT';
  const registrationOpen = !isBeforeReg && !isRegClosedByDate && !isRegClosedByStatus;

  const isSubClosedByDate = subDeadline && now > new Date(subDeadline);
  const submissionOpen = !isBeforeReg && !isSubClosedByDate && competition.status !== 'RESULT';

  let phaseLabel = 'Registrations Open';
  if (competition.resultsPublished || competition.status === 'RESULT') {
    phaseLabel = 'Results Published';
  } else if (evalStart && evalEnd && now >= new Date(evalStart) && now <= new Date(evalEnd)) {
    phaseLabel = 'Jury Evaluation';
  } else if (isSubClosedByDate || competition.status === 'EVALUATION') {
    phaseLabel = 'Submissions Closed';
  } else if (isRegClosedByDate || competition.status === 'REGISTRATIONS_CLOSED') {
    phaseLabel = 'Submissions Open (Registration Closed)';
  } else if (isBeforeReg) {
    phaseLabel = 'Opening Soon';
  }

  return {
    now: now.toISOString(),
    isBeforeReg: Boolean(isBeforeReg),
    isRegClosedByDate: Boolean(isRegClosedByDate),
    isSubClosedByDate: Boolean(isSubClosedByDate),
    registrationOpen,
    submissionOpen,
    resultsPublished: Boolean(competition.resultsPublished),
    phaseLabel,
    regStart,
    regEnd,
    subDeadline,
    evalStart,
    evalEnd,
    resDate,
  };
}

/**
 * Recomputes cached aggregate score on a submission from all jury evaluations.
 */
export async function recomputeSubmissionScore(submissionId) {
  const agg = await prisma.competitionJudging.aggregate({
    where: { submissionId },
    _avg: { totalScore: true },
    _count: { id: true },
  });
  const averageScore = agg._avg.totalScore !== null ? Math.round(agg._avg.totalScore * 100) / 100 : null;
  const judgingCount = agg._count.id || 0;

  return prisma.competitionSubmission.update({
    where: { id: submissionId },
    data: { averageScore, judgingCount },
  });
}

/**
 * Computes participant-level consolidated leaderboard for Admin review only.
 * Takes each participant's highest-scoring approved/submitted photograph
 * (and also shows average across all scored entries) for fair tie-breaking.
 * Strictly ignores packageType and paymentStatus.
 */
export async function computeAdminLeaderboard(competitionId) {
  const registrations = await prisma.competitionRegistration.findMany({
    where: {
      competitionId,
      registrationStatus: { notIn: ['WITHDRAWN', 'DISQUALIFIED'] },
      submissions: {
        some: { submissionStatus: { not: 'REJECTED' } },
      },
    },
    select: {
      id: true,
      registrationNumber: true,
      anonymousCode: true,
      fullName: true,
      city: true,
      state: true,
      category: true,
      packageType: true, // Displayed ONLY to admin for fulfilment transparency, never used in scoring/sorting
      photoPublicationConsent: true,
      submissions: {
        where: { submissionStatus: { not: 'REJECTED' } },
        select: {
          id: true,
          title: true,
          imageUrl: true,
          averageScore: true,
          judgingCount: true,
          submissionStatus: true,
          judgings: {
            select: {
              creativityScore: true,
              compositionScore: true,
              lightingScore: true,
              stylingScore: true,
              storytellingScore: true,
              totalScore: true,
              tieBreakNote: true,
            },
          },
        },
      },
      awards: {
        select: {
          id: true,
          awardType: true,
          position: true,
          awardTitle: true,
          published: true,
        },
      },
    },
  });

  const rows = registrations.map((reg) => {
    const scoredSubs = reg.submissions.filter((s) => typeof s.averageScore === 'number');
    scoredSubs.sort((a, b) => (b.averageScore || 0) - (a.averageScore || 0));
    const best = scoredSubs[0] || null;
    const avgCreativity =
      best && best.judgings.length > 0
        ? Math.round((best.judgings.reduce((sum, j) => sum + j.creativityScore, 0) / best.judgings.length) * 100) / 100
        : 0;
    const avgStorytelling =
      best && best.judgings.length > 0
        ? Math.round((best.judgings.reduce((sum, j) => sum + j.storytellingScore, 0) / best.judgings.length) * 100) / 100
        : 0;

    return {
      registrationId: reg.id,
      registrationNumber: reg.registrationNumber,
      anonymousCode: reg.anonymousCode,
      fullName: reg.fullName,
      city: reg.city,
      state: reg.state,
      category: reg.category,
      packageType: reg.packageType,
      photoPublicationConsent: reg.photoPublicationConsent,
      bestSubmission: best
        ? {
            id: best.id,
            title: best.title,
            imageUrl: best.imageUrl,
            averageScore: best.averageScore,
            judgingCount: best.judgingCount,
          }
        : null,
      bestScore: best?.averageScore ?? null,
      judgingCount: best?.judgingCount ?? 0,
      avgCreativity,
      avgStorytelling,
      totalSubmissions: reg.submissions.length,
      currentAward: reg.awards[0] || null,
    };
  });

  // Sort strictly by score (tie-break: Creativity, then Storytelling) — NEVER payment
  rows.sort((a, b) => {
    const scoreDiff = (b.bestScore ?? -1) - (a.bestScore ?? -1);
    if (scoreDiff !== 0) return scoreDiff;
    const creatDiff = b.avgCreativity - a.avgCreativity;
    if (creatDiff !== 0) return creatDiff;
    return b.avgStorytelling - a.avgStorytelling;
  });

  // Flag ties
  return rows.map((row, idx) => {
    const prev = rows[idx - 1];
    const next = rows[idx + 1];
    const isTied =
      row.bestScore !== null &&
      ((prev && prev.bestScore === row.bestScore) || (next && next.bestScore === row.bestScore));
    return { ...row, rank: idx + 1, isTied };
  });
}

export function getBaseUrl() {
  return process.env.NEXTAUTH_URL || 'https://upgradeskills.co.in';
}
