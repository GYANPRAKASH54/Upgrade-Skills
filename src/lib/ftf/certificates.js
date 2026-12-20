import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import QRCode from 'qrcode';
import { FTF_CATEGORY_MAP, FTF_ORGANIZER, FTF_TITLE, formatISTDate } from './constants';
import { getBaseUrl } from './service';

const COLOR_OBSIDIAN = rgb(0.05, 0.05, 0.06);
const COLOR_GOLD = rgb(0.77, 0.63, 0.35); // #C5A059 champagne gold
const COLOR_GOLD_DARK = rgb(0.55, 0.43, 0.18);
const COLOR_CHARCOAL = rgb(0.2, 0.2, 0.22);
const COLOR_MUTED = rgb(0.42, 0.42, 0.46);
const COLOR_WHITE = rgb(1, 1, 1);
const COLOR_IVORY = rgb(0.985, 0.98, 0.965);

function safePdfText(str) {
  // Standard PDF Helvetica/Times fonts only encode WinAnsi safely; normalize unsupported chars
  return String(str ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u20B9/g, 'INR ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

function getCertificateHeading(certificateType) {
  switch (certificateType) {
    case 'CHAMPION':
      return { superTitle: 'CERTIFICATE OF EXCELLENCE', mainTitle: 'First Position — Champion' };
    case 'FIRST_RUNNER_UP':
      return { superTitle: 'CERTIFICATE OF EXCELLENCE', mainTitle: 'Second Position — First Runner-Up' };
    case 'SECOND_RUNNER_UP':
      return { superTitle: 'CERTIFICATE OF EXCELLENCE', mainTitle: 'Third Position — Second Runner-Up' };
    case 'MERIT_FINALIST':
      return { superTitle: 'CERTIFICATE OF MERIT', mainTitle: 'Top 10 National Finalist' };
    default:
      return { superTitle: 'CERTIFICATE OF PARTICIPATION', mainTitle: 'Official Competition Entry' };
  }
}

function wrapText(text, font, size, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an A4 Landscape (841.89 x 595.28 pt) editorial certificate PDF buffer
 * with black, white, and champagne-gold branding and an embedded QR verification code.
 */
export async function generateCertificatePdfBytes(certificate) {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${certificate.certificateNumber} — ${FTF_TITLE}`);
  pdfDoc.setAuthor(FTF_ORGANIZER);
  pdfDoc.setSubject(`Official Digital Certificate for ${certificate.recipientName}`);
  pdfDoc.setCreator(`${FTF_ORGANIZER} Certificate Engine`);

  const width = 841.89;
  const height = 595.28;
  const page = pdfDoc.addPage([width, height]);

  const times = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const timesBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const timesItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Subtle ivory canvas
  page.drawRectangle({ x: 0, y: 0, width, height, color: COLOR_IVORY });

  // Side editorial obsidian bands
  page.drawRectangle({ x: 0, y: 0, width: 28, height, color: COLOR_OBSIDIAN });
  page.drawRectangle({ x: width - 28, y: 0, width: 28, height, color: COLOR_OBSIDIAN });

  // Top & bottom thin gold bands
  page.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: COLOR_GOLD });
  page.drawRectangle({ x: 0, y: 0, width, height: 10, color: COLOR_GOLD });

  // Outer & inner luxury double frame
  page.drawRectangle({
    x: 48,
    y: 34,
    width: width - 96,
    height: height - 68,
    borderColor: COLOR_OBSIDIAN,
    borderWidth: 1.5,
  });
  page.drawRectangle({
    x: 56,
    y: 42,
    width: width - 112,
    height: height - 84,
    borderColor: COLOR_GOLD,
    borderWidth: 0.9,
  });

  // Top obsidian medallion strip
  const headerBarW = 460;
  page.drawRectangle({
    x: (width - headerBarW) / 2,
    y: height - 96,
    width: headerBarW,
    height: 36,
    color: COLOR_OBSIDIAN,
    borderColor: COLOR_GOLD,
    borderWidth: 0.8,
  });
  const orgText = safePdfText('UPGRADESKILLS  |  NATIONAL ONLINE PHOTOGRAPHY COMPETITION');
  const orgW = sansBold.widthOfTextAtSize(orgText, 8.5);
  page.drawText(orgText, {
    x: (width - orgW) / 2,
    y: height - 81,
    size: 8.5,
    font: sansBold,
    color: COLOR_GOLD,
  });

  // Certificate ID top-left & Issue date top-right inside frame
  const idLabel = safePdfText(`CERTIFICATE ID: ${certificate.certificateNumber}`);
  page.drawText(idLabel, { x: 74, y: height - 64, size: 7.5, font: sansBold, color: COLOR_MUTED });

  const dateLabel = safePdfText(`ISSUED: ${formatISTDate(certificate.issuedAt).toUpperCase()}`);
  const dateW = sansBold.widthOfTextAtSize(dateLabel, 7.5);
  page.drawText(dateLabel, { x: width - 74 - dateW, y: height - 64, size: 7.5, font: sansBold, color: COLOR_MUTED });

  // Super Title & Competition Title
  const heading = getCertificateHeading(certificate.certificateType);
  const superTitle = safePdfText(heading.superTitle);
  const superW = sansBold.widthOfTextAtSize(superTitle, 11);
  page.drawText(superTitle, {
    x: (width - superW) / 2,
    y: height - 142,
    size: 11,
    font: sansBold,
    color: COLOR_GOLD_DARK,
  });

  const compTitle = safePdfText('FRAME THE FASHION 2027');
  const compW = timesBold.widthOfTextAtSize(compTitle, 32);
  page.drawText(compTitle, {
    x: (width - compW) / 2,
    y: height - 186,
    size: 32,
    font: timesBold,
    color: COLOR_OBSIDIAN,
  });

  // Ornamental gold rule
  page.drawLine({
    start: { x: width / 2 - 120, y: height - 200 },
    end: { x: width / 2 + 120, y: height - 200 },
    thickness: 1.2,
    color: COLOR_GOLD,
  });

  // Presented to
  const presented = safePdfText('This certificate is proudly presented to');
  const presW = timesItalic.widthOfTextAtSize(presented, 14);
  page.drawText(presented, {
    x: (width - presW) / 2,
    y: height - 234,
    size: 14,
    font: timesItalic,
    color: COLOR_CHARCOAL,
  });

  // Recipient Name (auto-sized for long names)
  const recipient = safePdfText(certificate.recipientName.toUpperCase());
  let nameSize = 36;
  while (nameSize > 20 && timesBold.widthOfTextAtSize(recipient, nameSize) > 640) {
    nameSize -= 2;
  }
  const nameW = timesBold.widthOfTextAtSize(recipient, nameSize);
  page.drawText(recipient, {
    x: (width - nameW) / 2,
    y: height - 284,
    size: nameSize,
    font: timesBold,
    color: COLOR_OBSIDIAN,
  });

  // Subtle underline below name
  const lineHalf = Math.max(150, Math.min(280, nameW / 2 + 24));
  page.drawLine({
    start: { x: width / 2 - lineHalf, y: height - 296 },
    end: { x: width / 2 + lineHalf, y: height - 296 },
    thickness: 1,
    color: COLOR_GOLD,
  });

  // Award label badge (for winners / finalists)
  const awardLabel = safePdfText(certificate.awardLabel || heading.mainTitle);
  const awardW = sansBold.widthOfTextAtSize(awardLabel.toUpperCase(), 10.5);
  const pillW = Math.max(240, awardW + 44);
  page.drawRectangle({
    x: (width - pillW) / 2,
    y: height - 332,
    width: pillW,
    height: 24,
    color: certificate.certificateType === 'PARTICIPATION' ? COLOR_WHITE : COLOR_OBSIDIAN,
    borderColor: COLOR_GOLD,
    borderWidth: 1,
  });
  page.drawText(awardLabel.toUpperCase(), {
    x: (width - awardW) / 2,
    y: height - 323.5,
    size: 10.5,
    font: sansBold,
    color: certificate.certificateType === 'PARTICIPATION' ? COLOR_GOLD_DARK : COLOR_GOLD,
  });

  // Citation Paragraph
  const catTitle = FTF_CATEGORY_MAP[certificate.category]?.title || certificate.category;
  const bodyCopy =
    certificate.certificateType === 'PARTICIPATION'
      ? `In recognition of active participation in Frame the Fashion 2027, a National Online Fashion Photography Competition organised by UpGradeSkills, competing in the ${catTitle} category.`
      : `For achieving distinction as ${certificate.awardLabel || heading.mainTitle} in Frame the Fashion 2027, a National Online Fashion Photography Competition organised by UpGradeSkills, under the ${catTitle} category following blind jury evaluation.`;

  const wrappedLines = wrapText(safePdfText(bodyCopy), times, 13, 610);
  let yCursor = height - 368;
  for (const line of wrappedLines) {
    const lw = times.widthOfTextAtSize(line, 13);
    page.drawText(line, {
      x: (width - lw) / 2,
      y: yCursor,
      size: 13,
      font: times,
      color: COLOR_CHARCOAL,
    });
    yCursor -= 20;
  }

  // Footer Row: Left (Verification QR + URL), Center (Seal), Right (Authorised Signatory)
  const verifyUrl = `${getBaseUrl()}/verify-certificate/${certificate.certificateNumber}`;
  const qrPngBuffer = await QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 240,
    margin: 1,
    color: { dark: '#0d0d0f', light: '#faf9f5' },
  });
  const qrImage = await pdfDoc.embedPng(qrPngBuffer);

  // QR Box left
  page.drawRectangle({
    x: 84,
    y: 66,
    width: 78,
    height: 78,
    borderColor: COLOR_GOLD,
    borderWidth: 0.9,
    color: COLOR_WHITE,
  });
  page.drawImage(qrImage, { x: 88, y: 70, width: 70, height: 70 });
  page.drawText(safePdfText('SCAN TO VERIFY'), {
    x: 88,
    y: 55,
    size: 7.5,
    font: sansBold,
    color: COLOR_MUTED,
  });
  page.drawText(safePdfText(`CODE: ${certificate.verificationCode}`), {
    x: 172,
    y: 102,
    size: 7.5,
    font: sansBold,
    color: COLOR_CHARCOAL,
  });
  page.drawText(safePdfText(`upgradeskills.co.in/verify-certificate/`), {
    x: 172,
    y: 89,
    size: 7,
    font: sans,
    color: COLOR_MUTED,
  });
  page.drawText(safePdfText(certificate.certificateNumber), {
    x: 172,
    y: 78,
    size: 7,
    font: sansBold,
    color: COLOR_GOLD_DARK,
  });

  // Center Gold Editorial Seal
  page.drawCircle({
    x: width / 2,
    y: 102,
    size: 36,
    color: COLOR_OBSIDIAN,
    borderColor: COLOR_GOLD,
    borderWidth: 2,
  });
  page.drawCircle({
    x: width / 2,
    y: 102,
    size: 29,
    borderColor: COLOR_GOLD,
    borderWidth: 0.8,
  });
  const sealTop = 'VERIFIED';
  const sealBot = 'UGS · 2027';
  page.drawText(sealTop, {
    x: width / 2 - sansBold.widthOfTextAtSize(sealTop, 7.5) / 2,
    y: 106,
    size: 7.5,
    font: sansBold,
    color: COLOR_GOLD,
  });
  page.drawText(sealBot, {
    x: width / 2 - sansBold.widthOfTextAtSize(sealBot, 6.5) / 2,
    y: 94,
    size: 6.5,
    font: sans,
    color: COLOR_WHITE,
  });

  // Right Signatory
  const sigCenterX = width - 178;
  const sigName = safePdfText(certificate.signatoryName || 'Competition Director');
  const sigTitle = safePdfText(certificate.signatoryTitle || 'Authorised Signatory, UpGradeSkills');
  page.drawText(sigName, {
    x: sigCenterX - timesItalic.widthOfTextAtSize(sigName, 17) / 2,
    y: 98,
    size: 17,
    font: timesItalic,
    color: COLOR_OBSIDIAN,
  });
  page.drawLine({
    start: { x: sigCenterX - 96, y: 88 },
    end: { x: sigCenterX + 96, y: 88 },
    thickness: 0.9,
    color: COLOR_OBSIDIAN,
  });
  page.drawText(sigTitle, {
    x: sigCenterX - sans.widthOfTextAtSize(sigTitle, 8) / 2,
    y: 74,
    size: 8,
    font: sans,
    color: COLOR_MUTED,
  });

  // Small honest disclaimer inside bottom border (no false accreditation claims)
  const disclaimer = safePdfText(
    'Issued independently by UpGradeSkills for Frame the Fashion 2027. Verify authenticity online using the Certificate ID or QR code.'
  );
  page.drawText(disclaimer, {
    x: (width - sans.widthOfTextAtSize(disclaimer, 6.5)) / 2,
    y: 20,
    size: 6.5,
    font: sans,
    color: COLOR_MUTED,
  });

  return pdfDoc.save();
}
