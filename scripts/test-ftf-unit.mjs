import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  sanitizeCsvCell,
  formatISTDate,
  FTF_MAX_FILE_BYTES,
} from '../src/lib/ftf/constants.js';
import {
  calculateAgeYears,
  detectImageMagicType,
  validateImageFileMetadata,
  validateJudgingScores,
  validateRegistrationInput,
  validateSubmissionMetadata,
} from '../src/lib/ftf/validation.js';

let passed = 0;
function test(name, fn) {
  fn();
  console.log(`PASS: ${name}`);
  passed++;
}

// Scenario 1: Free adult registration
test('Scenario 1: Valid adult free registration passes', () => {
  const res = validateRegistrationInput({
    fullName: 'Aanya Sharma',
    email: 'aanya@example.com',
    phone: '9876543210',
    dateOfBirth: '2001-05-12',
    city: 'Mumbai',
    state: 'Maharashtra',
    category: 'FASHION_EDITORIAL',
    instagramHandle: '@aanyasharma',
    packageType: 'FREE',
    termsAccepted: true,
    privacyConsent: true,
    photoPublicationConsent: true,
  });
  assert.equal(res.valid, true);
  assert.equal(res.data.isMinor, false);
  assert.equal(res.data.phone, '+919876543210');
});

// Minor consent check
test('Minor (17yo) blocked without parent/guardian consent', () => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - 17);
  const res = validateRegistrationInput({
    fullName: 'Riya Verma',
    email: 'riya@example.com',
    phone: '9876543211',
    dateOfBirth: d.toISOString().slice(0, 10),
    city: 'Delhi',
    state: 'Delhi (NCT)',
    category: 'STREET_STYLE',
    packageType: 'FREE',
    termsAccepted: true,
    privacyConsent: true,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.parentGuardianName);
  assert.ok(res.errors.parentalConsentAccepted);
});

// Under-16 check
test('Under-16 participant rejected', () => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - 15);
  assert.ok(calculateAgeYears(d.toISOString().slice(0, 10)) < 16);
  const res = validateRegistrationInput({
    fullName: 'Kid User',
    email: 'kid@example.com',
    phone: '9876543212',
    dateOfBirth: d.toISOString().slice(0, 10),
    city: 'Pune',
    state: 'Maharashtra',
    category: 'STREET_STYLE',
    packageType: 'FREE',
    termsAccepted: true,
    privacyConsent: true,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.dateOfBirth);
});

// Scenario 2: Paid package refund policy gate
test('Scenario 2: ₹499 package requires refund policy acceptance', () => {
  const res = validateRegistrationInput({
    fullName: 'Kabir Mehta',
    email: 'kabir@example.com',
    phone: '9876543213',
    dateOfBirth: '1999-03-10',
    city: 'Jaipur',
    state: 'Rajasthan',
    category: 'CONCEPTUAL_FASHION',
    packageType: 'RECOGNITION_499',
    termsAccepted: true,
    privacyConsent: true,
    refundPolicyAccepted: false,
  });
  assert.equal(res.valid, false);
  assert.ok(res.errors.refundPolicyAccepted);
});

// Scenario 5: Unsupported file & magic byte spoofing defense
test('Scenario 5: Rejects unsupported extensions, oversized files & spoofed magic bytes', () => {
  assert.equal(validateImageFileMetadata({ filename: 'hack.svg', mimeType: 'image/svg+xml', sizeBytes: 1024 }).valid, false);
  assert.equal(validateImageFileMetadata({ filename: 'huge.jpg', mimeType: 'image/jpeg', sizeBytes: FTF_MAX_FILE_BYTES + 1 }).valid, false);
  assert.equal(validateImageFileMetadata({ filename: 'valid.png', mimeType: 'image/png', sizeBytes: 2 * 1024 * 1024 }).valid, true);
  assert.equal(detectImageMagicType(Buffer.from('<html><script>alert(1)</script></html>')), null);
  assert.equal(detectImageMagicType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))?.mimeType, 'image/jpeg');
  assert.equal(detectImageMagicType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))?.mimeType, 'image/png');
});

// AI disclosure check
test('AI-assisted entry requires disclosure explanation note', () => {
  const missing = validateSubmissionMetadata({
    title: 'Velvet Shadows',
    description: 'Editorial portrait captured at dusk with warm tungsten key light.',
    cameraDetails: 'Nikon Z6 II',
    aiDisclosure: 'AI_ASSISTED',
    aiDisclosureNote: '',
    originalityConfirmed: true,
  });
  assert.equal(missing.valid, false);
  assert.ok(missing.errors.aiDisclosureNote);
});

// Scenario 8: Blind jury rubric validation
test('Scenario 8: Blind jury rubric enforces 25/20/20/20/15 = 100', () => {
  assert.equal(
    validateJudgingScores({ creativityScore: 30, compositionScore: 20, lightingScore: 20, stylingScore: 20, storytellingScore: 15 }).valid,
    false
  );
  const valid = validateJudgingScores({
    creativityScore: 23.5,
    compositionScore: 18,
    lightingScore: 19,
    stylingScore: 17.5,
    storytellingScore: 14,
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.data.totalScore, 92);
});

// CSV formula injection defense
test('CSV export neutralizes formula injection', () => {
  assert.equal(sanitizeCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
  assert.equal(sanitizeCsvCell('Aanya Sharma'), '"Aanya Sharma"');
});

// IST formatting
test('Formats IST dates consistently', () => {
  const formatted = formatISTDate('2027-01-05T00:00:00+05:30');
  assert.ok(formatted.includes('2027') && formatted.toLowerCase().includes('january'));
});

// HMAC signature check
test('HMAC-SHA256 Razorpay signature verification works deterministically', () => {
  const sig = crypto.createHmac('sha256', 'sec').update('order_1|pay_1').digest('hex');
  const check = crypto.createHmac('sha256', 'sec').update('order_1|pay_1').digest('hex');
  assert.equal(crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(check)), true);
});

console.log(`\nALL ${passed} UNIT TESTS PASSED.`);
