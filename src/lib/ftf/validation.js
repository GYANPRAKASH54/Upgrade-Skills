import {
  FTF_ALLOWED_EXTENSIONS,
  FTF_ALLOWED_MIME_TYPES,
  FTF_AI_DISCLOSURE_OPTIONS,
  FTF_CATEGORIES,
  FTF_INDIAN_STATES,
  FTF_MAX_FILE_BYTES,
  FTF_MIN_AGE,
} from './constants.js';

const VALID_CATEGORIES = new Set(FTF_CATEGORIES.map((c) => c.id));
const VALID_STATES = new Set(FTF_INDIAN_STATES);
const VALID_AI = new Set(FTF_AI_DISCLOSURE_OPTIONS.map((a) => a.value));

export function cleanText(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/[^\d+]/g, '').trim();
  const numericOnly = digits.replace(/^\+?91/, '').replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(numericOnly)) {
    return null;
  }
  return `+91${numericOnly}`;
}

export function calculateAgeYears(dobInput, referenceDate = new Date()) {
  const dob = new Date(dobInput);
  if (Number.isNaN(dob.getTime())) return null;
  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const m = referenceDate.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && referenceDate.getUTCDate() < dob.getUTCDate())) {
    age--;
  }
  return age;
}

export function validateRegistrationInput(body, minAge = FTF_MIN_AGE) {
  const errors = {};

  const fullName = cleanText(body.fullName, 120);
  if (fullName.length < 2) errors.fullName = 'Full name must be at least 2 characters.';

  const email = cleanText(body.email, 180).toLowerCase();
  if (!isValidEmail(email)) errors.email = 'Enter a valid email address.';

  const phone = normalizePhone(body.phone);
  if (!phone) errors.phone = 'Enter a valid 10-digit Indian mobile number.';

  const dobStr = cleanText(body.dateOfBirth, 30);
  const age = calculateAgeYears(dobStr);
  if (age === null || age < 5 || age > 110) {
    errors.dateOfBirth = 'Enter a valid date of birth.';
  } else if (age < minAge) {
    errors.dateOfBirth = `Participants must be at least ${minAge} years old to compete.`;
  }

  const isMinor = age !== null && age >= minAge && age < 18;
  const parentGuardianName = cleanText(body.parentGuardianName, 120);
  const parentGuardianPhone = body.parentGuardianPhone ? normalizePhone(body.parentGuardianPhone) : null;
  const parentGuardianEmail = cleanText(body.parentGuardianEmail, 180).toLowerCase();
  const parentalConsentAccepted = Boolean(body.parentalConsentAccepted);

  if (isMinor) {
    if (parentGuardianName.length < 2) {
      errors.parentGuardianName = 'Parent/guardian name is required for participants under 18.';
    }
    if (!parentGuardianPhone) {
      errors.parentGuardianPhone = 'Valid parent/guardian mobile number is required.';
    }
    if (parentGuardianEmail && !isValidEmail(parentGuardianEmail)) {
      errors.parentGuardianEmail = 'Enter a valid parent/guardian email address.';
    }
    if (!parentalConsentAccepted) {
      errors.parentalConsentAccepted = 'Parent/guardian consent is mandatory for participants under 18.';
    }
  }

  const college = cleanText(body.college, 180) || null;
  const city = cleanText(body.city, 100);
  if (city.length < 2) errors.city = 'City is required.';

  const state = cleanText(body.state, 100);
  if (!VALID_STATES.has(state)) errors.state = 'Please select a valid Indian state or union territory.';

  const category = cleanText(body.category, 50).toUpperCase();
  if (!VALID_CATEGORIES.has(category)) errors.category = 'Please select one valid photography category.';

  let instagramHandle = cleanText(body.instagramHandle, 80) || null;
  if (instagramHandle) {
    instagramHandle = instagramHandle.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '').replace(/^@/, '');
    if (!/^[A-Za-z0-9._]{1,30}$/.test(instagramHandle)) {
      errors.instagramHandle = 'Enter a valid Instagram username (letters, numbers, dot, underscore).';
    } else {
      instagramHandle = `@${instagramHandle}`;
    }
  }

  const packageType = body.packageType === 'RECOGNITION_499' ? 'RECOGNITION_499' : 'FREE';

  const termsAccepted = Boolean(body.termsAccepted);
  const privacyConsent = Boolean(body.privacyConsent);
  const marketingConsent = Boolean(body.marketingConsent);
  const photoPublicationConsent = Boolean(body.photoPublicationConsent);
  const refundPolicyAccepted = Boolean(body.refundPolicyAccepted);

  if (!termsAccepted) errors.termsAccepted = 'You must accept the Competition Terms & Conditions and Rules.';
  if (!privacyConsent) errors.privacyConsent = 'Privacy Policy consent is required to register.';
  if (packageType === 'RECOGNITION_499' && !refundPolicyAccepted) {
    errors.refundPolicyAccepted = 'Please acknowledge the refund and cancellation terms for the ₹499 package.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      fullName,
      email,
      phone,
      dateOfBirth: dobStr ? new Date(`${dobStr.slice(0, 10)}T00:00:00.000Z`) : null,
      isMinor,
      parentGuardianName: isMinor ? parentGuardianName : null,
      parentGuardianPhone: isMinor ? parentGuardianPhone : null,
      parentGuardianEmail: isMinor && parentGuardianEmail ? parentGuardianEmail : null,
      parentalConsentAccepted: isMinor ? parentalConsentAccepted : false,
      college,
      city,
      state,
      category,
      instagramHandle,
      packageType,
      termsAccepted,
      privacyConsent,
      marketingConsent,
      photoPublicationConsent,
      refundPolicyAccepted,
    },
  };
}

export function validateProfileUpdate(body) {
  const errors = {};
  const fullName = cleanText(body.fullName, 120);
  const phone = body.phone ? normalizePhone(body.phone) : null;
  const college = cleanText(body.college, 180) || null;
  const city = cleanText(body.city, 100);
  const state = cleanText(body.state, 100);
  let instagramHandle = cleanText(body.instagramHandle, 80) || null;
  const deliveryAddress = cleanText(body.deliveryAddress, 400) || null;
  const deliveryPostalCode = cleanText(body.deliveryPostalCode, 10) || null;

  if (body.fullName !== undefined && fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  if (body.phone !== undefined && !phone) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (body.city !== undefined && city.length < 2) {
    errors.city = 'City must be at least 2 characters.';
  }
  if (body.state !== undefined && !VALID_STATES.has(state)) {
    errors.state = 'Select a valid Indian state or UT.';
  }
  if (body.instagramHandle !== undefined && instagramHandle) {
    instagramHandle = instagramHandle.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '').replace(/^@/, '');
    if (!/^[A-Za-z0-9._]{1,30}$/.test(instagramHandle)) {
      errors.instagramHandle = 'Invalid Instagram username.';
    } else {
      instagramHandle = `@${instagramHandle}`;
    }
  }
  if (deliveryPostalCode && !/^\d{6}$/.test(deliveryPostalCode)) {
    errors.deliveryPostalCode = 'Enter a valid 6-digit Indian PIN code.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      ...(body.fullName !== undefined ? { fullName } : {}),
      ...(body.phone !== undefined ? { phone } : {}),
      ...(body.college !== undefined ? { college } : {}),
      ...(body.city !== undefined ? { city } : {}),
      ...(body.state !== undefined ? { state } : {}),
      ...(body.instagramHandle !== undefined ? { instagramHandle } : {}),
      ...(body.deliveryAddress !== undefined ? { deliveryAddress } : {}),
      ...(body.deliveryPostalCode !== undefined ? { deliveryPostalCode } : {}),
      ...(body.marketingConsent !== undefined ? { marketingConsent: Boolean(body.marketingConsent) } : {}),
      ...(body.photoPublicationConsent !== undefined ? { photoPublicationConsent: Boolean(body.photoPublicationConsent) } : {}),
    },
  };
}

export function validateSubmissionMetadata(body) {
  const errors = {};
  const title = cleanText(body.title, 120);
  const description = cleanText(body.description, 1200);
  const cameraDetails = cleanText(body.cameraDetails, 160);
  const aiDisclosure = cleanText(body.aiDisclosure, 40).toUpperCase();
  const aiDisclosureNote = cleanText(body.aiDisclosureNote, 400) || null;
  const originalityConfirmed = Boolean(body.originalityConfirmed);

  if (title.length < 3) errors.title = 'Photograph title must be at least 3 characters.';
  if (description.length < 15) errors.description = 'Description must be at least 15 characters.';
  if (cameraDetails.length < 2) errors.cameraDetails = 'Please specify the camera or mobile device used.';
  if (!VALID_AI.has(aiDisclosure)) errors.aiDisclosure = 'Please select an AI editing/generation disclosure option.';
  if (!originalityConfirmed) errors.originalityConfirmed = 'You must confirm this photograph is your original work.';

  if ((aiDisclosure === 'AI_ASSISTED' || aiDisclosure === 'AI_GENERATED') && (!aiDisclosureNote || aiDisclosureNote.length < 5)) {
    errors.aiDisclosureNote = 'Please briefly describe the AI tools or edits applied.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      title,
      description,
      cameraDetails,
      aiDisclosure,
      aiDisclosureNote,
      originalityConfirmed,
    },
  };
}

export function validateImageFileMetadata({ filename, mimeType, sizeBytes }) {
  const ext = String(filename || '').split('.').pop()?.toLowerCase() || '';
  if (!FTF_ALLOWED_EXTENSIONS.includes(ext)) {
    return { valid: false, error: 'Unsupported file extension. Only JPG, JPEG, and PNG files are allowed.' };
  }
  const normalizedMime = String(mimeType || '').toLowerCase();
  if (!FTF_ALLOWED_MIME_TYPES.includes(normalizedMime)) {
    return { valid: false, error: 'Unsupported MIME type. Only image/jpeg and image/png are allowed.' };
  }
  const size = Number(sizeBytes);
  if (!Number.isFinite(size) || size <= 0) {
    return { valid: false, error: 'Invalid file size.' };
  }
  if (size > FTF_MAX_FILE_BYTES) {
    return { valid: false, error: 'File exceeds the maximum allowed size of 15 MB per photograph.' };
  }
  return { valid: true, ext };
}

/**
 * Inspect binary magic bytes to reject spoofed extensions / MIME types.
 */
export function detectImageMagicType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { format: 'jpeg', mimeType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { format: 'png', mimeType: 'image/png' };
  }
  return null;
}

export function validateJudgingScores(body) {
  const ranges = [
    { key: 'creativityScore', max: 25, label: 'Creativity & Originality' },
    { key: 'compositionScore', max: 20, label: 'Composition & Framing' },
    { key: 'lightingScore', max: 20, label: 'Lighting & Exposure' },
    { key: 'stylingScore', max: 20, label: 'Fashion Styling & Presentation' },
    { key: 'storytellingScore', max: 15, label: 'Storytelling & Visual Impact' },
  ];

  const errors = {};
  const scores = {};
  let totalScore = 0;

  for (const r of ranges) {
    const val = Number(body[r.key]);
    if (!Number.isFinite(val) || val < 0 || val > r.max) {
      errors[r.key] = `${r.label} must be between 0 and ${r.max}.`;
    } else {
      const rounded = Math.round(val * 100) / 100;
      scores[r.key] = rounded;
      totalScore += rounded;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      ...scores,
      totalScore: Math.round(totalScore * 100) / 100,
      comments: cleanText(body.comments, 1200) || null,
      tieBreakNote: cleanText(body.tieBreakNote, 400) || null,
    },
  };
}
