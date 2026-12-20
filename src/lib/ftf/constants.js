export const FTF_SLUG = 'frame-the-fashion-2027';
export const FTF_TITLE = 'Frame the Fashion 2027';
export const FTF_ORGANIZER = 'UpGradeSkills';
export const FTF_TAGLINE = 'Capture the Style. Create the Story. Own the Frame.';
export const FTF_HERO_SUB = 'Your Lens. Your Vision. Your Fashion Story.';
export const FTF_EVENT_TYPE = 'National Online Fashion Photography Competition';
export const FTF_MAX_SUBMISSIONS = 3;
export const FTF_MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
export const FTF_MIN_AGE = 16;
export const FTF_PACKAGE_PRICE_INR = 499;
export const FTF_TIMEZONE = 'Asia/Kolkata';

export const FTF_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
export const FTF_ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png'];

export const FTF_INITIAL_DATES = {
  registrationStartDate: '2027-01-05T00:00:00+05:30',
  registrationEndDate: '2027-01-25T23:59:59+05:30',
  submissionDeadline: '2027-01-31T23:59:59+05:30',
  evaluationStartDate: '2027-02-01T00:00:00+05:30',
  evaluationEndDate: '2027-02-05T23:59:59+05:30',
  resultDate: '2027-02-08T12:00:00+05:30',
  certificateDate: '2027-02-12T12:00:00+05:30',
  trophyDispatchDate: '2027-02-15T10:00:00+05:30',
};

export const FTF_CATEGORIES = [
  {
    id: 'FASHION_EDITORIAL',
    title: 'Fashion Editorial Photography',
    shortTitle: 'Editorial',
    image: '/images/ftf2027/cat-editorial.jpg',
    description:
      'Magazine-grade fashion storytelling combining garment styling, pose, mood, lighting, and cohesive art direction.',
    guidance:
      'Focus on visual narrative, strong subject styling, refined light control, and editorial composition worthy of a national lookbook.',
  },
  {
    id: 'STREET_STYLE',
    title: 'Street Style Photography',
    shortTitle: 'Street Style',
    image: '/images/ftf2027/cat-street.jpg',
    description:
      'Authentic, candid or lightly staged contemporary fashion captured in urban Indian environments, markets, cafés, and architecture.',
    guidance:
      'Showcase natural movement, environmental storytelling, personal style expression, and dynamic candid framing.',
  },
  {
    id: 'CONCEPTUAL_FASHION',
    title: 'Conceptual Fashion Photography',
    shortTitle: 'Conceptual',
    image: '/images/ftf2027/cat-conceptual.jpg',
    description:
      'Experimental, theme-driven fine-art fashion imagery built around metaphor, silhouettes, shadows, reflections, and bold visual concepts.',
    guidance:
      'Lead with an original creative idea. Describe your concept and clearly disclose any composite editing or AI assistance.',
  },
  {
    id: 'FASHION_PRODUCT',
    title: 'Fashion Product Photography',
    shortTitle: 'Product',
    image: '/images/ftf2027/cat-product.jpg',
    description:
      'Commercial and editorial still-life photography of apparel, footwear, jewellery, eyewear, bags, and handcrafted fashion accessories.',
    guidance:
      'Emphasise texture, craftsmanship, material fidelity, intentional prop styling, and crisp studio or natural lighting.',
  },
];

export const FTF_CATEGORY_MAP = Object.fromEntries(
  FTF_CATEGORIES.map((c) => [c.id, c])
);

export const FTF_AI_DISCLOSURE_OPTIONS = [
  {
    value: 'NONE',
    label: 'Unedited / Natural (No AI)',
    description: 'Straight out of camera or basic exposure/crop adjustments only.',
  },
  {
    value: 'MINOR_RETOUCH',
    label: 'Minor Retouching (No AI Generation)',
    description: 'Standard colour grading, contrast, skin/dust clean-up in Lightroom/Photoshop.',
  },
  {
    value: 'HEAVY_EDIT',
    label: 'Creative Post-Processing / Composite',
    description: 'Stylised grading, background cleanup, or manual composite layers without generative AI.',
  },
  {
    value: 'AI_ASSISTED',
    label: 'AI-Assisted Editing',
    description: 'Used AI tools for denoise, generative remove/fill, or background expansion.',
  },
  {
    value: 'AI_GENERATED',
    label: 'Substantially AI-Generated',
    description: 'Contains major AI-generated visual elements (must be noted explicitly).',
  },
];

export const FTF_JUDGING_CRITERIA = [
  { key: 'creativityScore', label: 'Creativity & Originality', max: 25, description: 'Distinctiveness of concept, visual voice, and fresh interpretation.' },
  { key: 'compositionScore', label: 'Composition & Framing', max: 20, description: 'Balance, geometry, depth, crop discipline, and focal clarity.' },
  { key: 'lightingScore', label: 'Lighting & Exposure', max: 20, description: 'Control of highlights, shadows, mood, dynamic range, and colour tone.' },
  { key: 'stylingScore', label: 'Fashion Styling & Presentation', max: 20, description: 'Cohesion of wardrobe, accessories, grooming, set design, and detail.' },
  { key: 'storytellingScore', label: 'Storytelling & Visual Impact', max: 15, description: 'Emotional resonance, narrative continuity, and lasting memorability.' },
];

export const FTF_AWARD_TYPES = {
  CHAMPION: { position: 1, title: 'Frame the Fashion Champion', certType: 'CHAMPION' },
  FIRST_RUNNER_UP: { position: 2, title: 'First Runner-Up', certType: 'FIRST_RUNNER_UP' },
  SECOND_RUNNER_UP: { position: 3, title: 'Second Runner-Up', certType: 'SECOND_RUNNER_UP' },
  TOP_10_FINALIST: { position: 4, title: 'Certificate of Merit (Top 10 Finalist)', certType: 'MERIT_FINALIST' },
};

export const FTF_TROPHY_STATUSES = [
  'ADDRESS_PENDING',
  'PENDING_PRODUCTION',
  'IN_PRODUCTION',
  'PERSONALIZED',
  'PACKAGED',
  'DISPATCHED',
  'DELIVERED',
  'ON_HOLD',
];

export const FTF_INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT)',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

export const FTF_FAQS = [
  {
    q: 'Is participation in Frame the Fashion 2027 really free?',
    a: 'Yes. Registration, submitting up to 3 photographs, and full eligibility for Top 3 Winners and Top 10 Finalists are 100% free (₹0). The ₹499 Recognition Package is completely optional and only adds a personalised digital participation certificate and a physical commemorative trophy delivered within India.',
  },
  {
    q: 'Does purchasing the ₹499 Recognition Package increase my chance of winning?',
    a: 'Never. Payment has zero influence on judging, finalist selection, or winner announcements. Jury evaluations are conducted blindly using anonymised entry codes — judges cannot see whether a participant chose Free or Paid.',
  },
  {
    q: 'Who is eligible to participate?',
    a: 'Any photography enthusiast, fashion design student, professional photographer, or content creator residing in India aged 16 years or older on the date of registration. Participants aged 16–17 must provide parent/guardian consent.',
  },
  {
    q: 'Can I use a smartphone camera or only a DSLR/mirrorless camera?',
    a: 'Both are welcome! Smartphones, DSLRs, mirrorless, and medium-format cameras are all eligible. Simply mention the device used during submission.',
  },
  {
    q: 'How many photographs can I submit?',
    a: 'Each participant selects one category and may upload up to 3 original photographs within that category. Accepted formats are JPG, JPEG, and PNG (maximum 15 MB per photograph).',
  },
  {
    q: 'Is AI editing or AI-generated imagery allowed?',
    a: 'Participants must honestly disclose any editing or AI assistance on every submission. Light retouching and colour grading are permitted. Purely AI-generated images presented as photographs are ineligible for awards and may be disqualified.',
  },
  {
    q: 'Who owns the copyright to my photographs?',
    a: 'You retain 100% ownership and copyright of your photographs. UpGradeSkills may feature winning or submitted images in competition galleries and promotional materials only with your explicit photo publication consent.',
  },
  {
    q: 'What happens if I win as a Free participant?',
    a: 'Free participants who place in the Top 3 or Top 10 Finalists receive their official winner/merit certificate and special winner recognition trophy (for Top 3) regardless of whether they purchased the ₹499 package.',
  },
  {
    q: 'When will certificates and trophies be delivered?',
    a: 'Digital certificates are scheduled to be issued on the official Certificate Distribution date configured by the organiser (initially 12 February 2027), and trophy dispatch begins on the Trophy Dispatch date (initially 15 February 2027) for confirmed delivery addresses across India.',
  },
  {
    q: 'What is the refund policy for the ₹499 Recognition Package?',
    a: 'Once a participant confirms payment, the order is queued for personalised certificate/trophy fulfilment. Refunds are permitted for duplicate payments, technical failures, or cancellation requests submitted before trophy production begins. Contact competitions@upgradeskills.co.in with your Registration ID.',
  },
];

export function formatISTDate(dateInput, includeTime = false) {
  if (!dateInput) return 'TBA';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return 'TBA';
  const opts = {
    timeZone: FTF_TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  };
  if (includeTime) {
    opts.hour = '2-digit';
    opts.minute = '2-digit';
    opts.hour12 = true;
  }
  return new Intl.DateTimeFormat('en-IN', opts).format(d) + (includeTime ? ' IST' : '');
}

export function formatISTDateInput(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: FTF_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

export function sanitizeCsvCell(value) {
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
  // Prevent CSV formula injection in Excel/Sheets
  const neutralized = /^[=+\-@\t\r]/.test(escaped) ? `'${escaped}` : escaped;
  return `"${neutralized}"`;
}
