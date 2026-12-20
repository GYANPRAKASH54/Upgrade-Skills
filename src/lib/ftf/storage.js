import crypto from 'crypto';
import { FTF_MAX_FILE_BYTES } from './constants';
import { detectImageMagicType } from './validation';

const ALLOWED_CLOUDINARY_FORMATS = new Set(['jpg', 'jpeg', 'png']);

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloud object storage (Cloudinary) is not configured.');
  }
  return { cloudName, apiKey, apiSecret };
}

function signParams(params, apiSecret) {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex');
}

/**
 * Generates short-lived signed parameters for direct browser -> Cloudinary upload.
 * Keeps files up to 15 MB off the Next.js/Vercel serverless request body limit.
 */
export function createSignedUploadParams(registrationNumber) {
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `upgradeskills/competitions/ftf-2027/${registrationNumber}`;
  const publicId = `entry_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const allowedFormats = 'jpg,jpeg,png';

  const signable = {
    allowed_formats: allowedFormats,
    folder,
    public_id: publicId,
    timestamp,
  };

  const signature = signParams(signable, apiSecret);

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    cloudName,
    apiKey,
    timestamp,
    folder,
    publicId,
    allowedFormats,
    signature,
    maxFileBytes: FTF_MAX_FILE_BYTES,
  };
}

/**
 * Server-side upload of a raw image Buffer with magic-byte verification.
 * Used as a secure fallback or for automated testing.
 */
export async function uploadImageBuffer({ buffer, registrationNumber, originalFilename }) {
  if (!buffer || buffer.length === 0) {
    throw new Error('Empty image file.');
  }
  if (buffer.length > FTF_MAX_FILE_BYTES) {
    throw new Error('File exceeds the 15 MB limit.');
  }
  const detected = detectImageMagicType(buffer);
  if (!detected) {
    throw new Error('Invalid image file signature. Only authentic JPG/JPEG and PNG images are accepted.');
  }

  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `upgradeskills/competitions/ftf-2027/${registrationNumber}`;
  const publicId = `entry_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  const signature = signParams(
    {
      allowed_formats: 'jpg,jpeg,png',
      folder,
      public_id: publicId,
      timestamp,
    },
    apiSecret
  );

  const form = new FormData();
  const blob = new Blob([buffer], { type: detected.mimeType });
  form.append('file', blob, originalFilename || `photo.${detected.format}`);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('public_id', publicId);
  form.append('allowed_formats', 'jpg,jpeg,png');
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Cloud storage upload failed.');
  }

  return {
    imageUrl: data.secure_url,
    imageStorageKey: data.public_id,
    mimeType: detected.mimeType,
    fileSizeBytes: data.bytes || buffer.length,
    width: data.width || null,
    height: data.height || null,
    format: data.format,
  };
}

/**
 * Verifies a direct-uploaded Cloudinary resource using the authenticated Admin API.
 * Never trusts client-provided URLs, sizes, or MIME types.
 */
export async function verifyUploadedCloudinaryAsset({ publicId, expectedFolderPrefix }) {
  if (!publicId || typeof publicId !== 'string') {
    throw new Error('Storage key is required.');
  }
  if (!publicId.startsWith(expectedFolderPrefix)) {
    throw new Error('Storage key does not belong to your registration.');
  }

  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const authHeader = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
  const encodedId = encodeURIComponent(publicId);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/resources/image/upload/${encodedId}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Basic ${authHeader}`,
      },
    }
  );

  if (!res.ok) {
    throw new Error('Uploaded image could not be verified in cloud storage.');
  }

  const resource = await res.json();
  const format = String(resource.format || '').toLowerCase();
  if (!ALLOWED_CLOUDINARY_FORMATS.has(format)) {
    // Attempt cleanup of invalid asset
    await deleteCloudinaryAsset(publicId).catch(() => {});
    throw new Error(`Unsupported stored image format: ${format}. Only JPG/JPEG and PNG are allowed.`);
  }

  const bytes = Number(resource.bytes || 0);
  if (bytes <= 0 || bytes > FTF_MAX_FILE_BYTES) {
    await deleteCloudinaryAsset(publicId).catch(() => {});
    throw new Error('Uploaded image exceeds the maximum allowed size of 15 MB.');
  }

  return {
    imageUrl: resource.secure_url,
    imageStorageKey: resource.public_id,
    mimeType: format === 'png' ? 'image/png' : 'image/jpeg',
    fileSizeBytes: bytes,
    width: resource.width || null,
    height: resource.height || null,
    format,
  };
}

export async function deleteCloudinaryAsset(publicId) {
  if (!publicId || !isCloudinaryConfigured()) return { deleted: false };
  const { cloudName, apiKey, apiSecret } = getCloudinaryConfig();
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signParams({ public_id: publicId, timestamp }, apiSecret);

  const form = new FormData();
  form.append('public_id', publicId);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
    method: 'POST',
    body: form,
  });

  if (!res.ok) return { deleted: false };
  const data = await res.json();
  return { deleted: data.result === 'ok' };
}
