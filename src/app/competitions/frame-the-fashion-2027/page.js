import Link from 'next/link';
import { ArrowRight, Award, Camera, Check, Mail, ShieldCheck, X } from 'lucide-react';
import { prisma } from '@/lib/db';
import {
  FTF_CATEGORIES,
  FTF_FAQS,
  FTF_HERO_SUB,
  FTF_JUDGING_CRITERIA,
  FTF_SLUG,
  FTF_TAGLINE,
  formatISTDate,
} from '@/lib/ftf/constants';
import { getCompetitionPhase, getOrSeedFTFCompetition } from '@/lib/ftf/service';
import EditorialFAQ from '@/components/ftf/EditorialFAQ';
import styles from './Editorial.module.css';

export const revalidate = 0;

export default async function FrameTheFashionLandingPage() {
  const competition = await getOrSeedFTFCompetition();
  const phase = getCompetitionPhase(competition);

  const [announcements, regCount] = await Promise.all([
    prisma.competitionAnnouncement.findMany({
      where: { competitionId: competition.id, isPublished: true },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: { id: true, title: true, message: true, createdAt: true },
    }),
    prisma.competitionRegistration.count({
      where: {
        competitionId: competition.id,
        registrationStatus: { notIn: ['WITHDRAWN', 'DISQUALIFIED'] },
      },
    }),
  ]);

  const rulesLines = (competition.rules || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const timelineItems = [
    { label: 'Registration Opens', date: formatISTDate(competition.registrationStartDate) },
    { label: 'Registration Closes', date: formatISTDate(competition.registrationEndDate, true) },
    { label: 'Submission Deadline', date: formatISTDate(competition.submissionDeadline, true) },
    {
      label: 'Jury Evaluation',
      date: `${formatISTDate(competition.evaluationStartDate)} – ${formatISTDate(competition.evaluationEndDate)}`,
    },
    { label: 'Winner Announcement', date: formatISTDate(competition.resultDate) },
    { label: 'Certificate Distribution', date: formatISTDate(competition.certificateDate) },
    { label: 'Trophy Dispatch Begins', date: formatISTDate(competition.trophyDispatchDate) },
  ];

  return (
    <>
      {/* Published Announcements Bar */}
      {announcements.length > 0 && (
        <div className={styles.announcementBanner}>
          <div className={styles.container}>
            <div className={styles.announcementRow}>
              <span className={styles.pillGold} style={{ padding: '3px 9px', fontSize: '10px' }}>
                Announcement
              </span>
              <strong>{announcements[0].title}</strong>
              <span style={{ color: 'rgba(255,255,255,0.78)' }}>{announcements[0].message}</span>
            </div>
          </div>
        </div>
      )}

      {/* Compact Editorial Sub-Navigation */}
      <nav className={styles.subnav} aria-label="Competition navigation">
        <div className={styles.container}>
          <div className={styles.subnavInner}>
            <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
              Frame the Fashion 2027
            </span>
            <div className={styles.subnavLinks}>
              <a href="#categories" className={styles.subnavLink}>Categories</a>
              <a href="#packages" className={styles.subnavLink}>Packages</a>
              <a href="#criteria" className={styles.subnavLink}>Judging</a>
              <a href="#dates" className={styles.subnavLink}>Dates</a>
              <Link href={`/competitions/${FTF_SLUG}/results`} className={styles.subnavLink}>Results</Link>
              <Link href={`/competitions/${FTF_SLUG}/rules`} className={styles.subnavLink}>Rules &amp; Legal</Link>
              <Link href={`/dashboard/competitions/${FTF_SLUG}`} className={styles.subnavLink} style={{ color: '#8b6d2e' }}>
                Dashboard
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* 1. HERO SECTION */}
      <section className={styles.hero}>
        <img
          src="/images/ftf2027/hero-editorial.jpg"
          alt="Frame the Fashion 2027 — Luxury editorial couture portrait"
          className={styles.heroImage}
        />
        <div className={styles.heroOverlay} />
        <div className={styles.heroContent}>
          <span className={styles.heroEyebrow}>
            NATIONAL ONLINE FASHION PHOTOGRAPHY COMPETITION
          </span>
          <h1 className={styles.heroTitle}>
            FRAME THE FASHION <span className={styles.heroYear}>2027</span>
          </h1>
          <p className={styles.heroSub}>{FTF_HERO_SUB}</p>
          <p className={styles.heroCopy}>
            Showcase your creativity and photography skills on a national platform. Organised by{' '}
            <strong>UpGradeSkills</strong> for photographers, fashion design students, and visual creators across India.
          </p>
          <div className={styles.heroActions}>
            <Link href={`/competitions/${FTF_SLUG}/register`} className={styles.btnGold}>
              Register for Free <ArrowRight size={15} />
            </Link>
            <a href="#about" className={styles.btnOutlineLight}>
              Explore Competition
            </a>
          </div>
          <div className={styles.heroMetaStrip}>
            <span>FREE PARTICIPATION</span>
            <span className={styles.heroMetaDivider}>|</span>
            <span>OPTIONAL ₹{competition.packagePrice} RECOGNITION PACKAGE</span>
            <span className={styles.heroMetaDivider}>|</span>
            <span>PAN INDIA</span>
            <span className={styles.phaseBadge}>
              <span className={styles.phaseDot} /> {phase.phaseLabel}
            </span>
          </div>
        </div>
      </section>

      {/* 2. ABOUT THE COMPETITION */}
      <section id="about" className={styles.sectionWhite}>
        <div className={styles.container}>
          <div className={styles.aboutGrid}>
            <div>
              <span className={styles.kicker}>About the Competition</span>
              <h2 className={styles.h2}>A National Stage for Indian Fashion Visual Storytelling</h2>
              <blockquote className={styles.taglineQuote}>&ldquo;{FTF_TAGLINE}&rdquo;</blockquote>
              <p className={styles.lead} style={{ marginBottom: '16px' }}>
                {competition.description}
              </p>
              <p className={styles.lead}>
                Whether you shoot on a flagship mirrorless body or a smartphone, entries are judged strictly on creative
                merit through blind jury scoring. Registration and award eligibility are completely free.
              </p>
            </div>
            <div className={styles.factGrid}>
              <div className={styles.factCell}>
                <div className={styles.factLabel}>Eligibility</div>
                <div className={styles.factValue}>Ages {competition.minAge}+</div>
              </div>
              <div className={styles.factCell}>
                <div className={styles.factLabel}>Mode &amp; Reach</div>
                <div className={styles.factValue}>Online · Pan India</div>
              </div>
              <div className={styles.factCell}>
                <div className={styles.factLabel}>Registration</div>
                <div className={styles.factValue}>Free (₹0)</div>
              </div>
              <div className={styles.factCell}>
                <div className={styles.factLabel}>Max Entries</div>
                <div className={styles.factValue}>{competition.maxSubmissions} Photos</div>
              </div>
              <div className={styles.factCell}>
                <div className={styles.factLabel}>Awards</div>
                <div className={styles.factValue}>Top 3 + Top 10</div>
              </div>
              <div className={styles.factCell}>
                <div className={styles.factLabel}>Registered</div>
                <div className={styles.factValue}>{regCount > 0 ? `${regCount}` : 'Open Soon'}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FOUR COMPETITION CATEGORIES */}
      <section id="categories" className={styles.section}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <span className={styles.kicker}>Curated Tracks</span>
            <h2 className={styles.h2}>Four Competition Categories</h2>
            <p className={styles.lead}>
              Select one category during registration and submit up to {competition.maxSubmissions} original photographs
              within that track.
            </p>
          </div>
          <div className={styles.categoryGrid}>
            {FTF_CATEGORIES.map((cat, idx) => (
              <article key={cat.id} className={styles.categoryCard}>
                <div className={styles.categoryImgWrap}>
                  <img src={cat.image} alt={cat.title} className={styles.categoryImg} loading="lazy" />
                </div>
                <div className={styles.categoryBody}>
                  <span className={styles.categoryNum}>Category 0{idx + 1}</span>
                  <h3 className={styles.categoryTitle}>{cat.title}</h3>
                  <p className={styles.categoryDesc}>{cat.description}</p>
                  <div className={styles.categoryGuidance}>
                    <strong style={{ color: '#8b6d2e' }}>Submission guidance:</strong> {cat.guidance}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. HOW TO PARTICIPATE */}
      <section className={styles.sectionDark}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <span className={styles.kickerLight}>The Process</span>
            <h2 className={styles.h2Light}>How to Participate</h2>
            <p className={styles.leadLight}>
              Four straightforward steps from registration to national jury evaluation.
            </p>
          </div>
          <div className={styles.stepsGrid}>
            <div className={styles.stepCard}>
              <div className={styles.stepNum}>01</div>
              <h3 className={styles.stepTitle}>Register Online</h3>
              <p className={styles.stepText}>
                Sign in and complete the registration form. Receive your unique ID (UGS-FTF-2027-XXXXXX) instantly.
              </p>
            </div>
            <div className={styles.stepCard}>
              <div className={styles.stepNum}>02</div>
              <h3 className={styles.stepTitle}>Choose Package</h3>
              <p className={styles.stepText}>
                Participate Free (₹0) or opt in to the ₹{competition.packagePrice} Certificate + Trophy Package anytime
                before distribution.
              </p>
            </div>
            <div className={styles.stepCard}>
              <div className={styles.stepNum}>03</div>
              <h3 className={styles.stepTitle}>Submit Up to 3 Photos</h3>
              <p className={styles.stepText}>
                Upload JPG, JPEG, or PNG images (max 15 MB each) with device details, originality confirmation, and AI
                disclosure.
              </p>
            </div>
            <div className={styles.stepCard}>
              <div className={styles.stepNum}>04</div>
              <h3 className={styles.stepTitle}>Blind Jury &amp; Results</h3>
              <p className={styles.stepText}>
                Entries are scored anonymously out of 100 points. Winners and Top 10 Finalists are announced on the
                official results page.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. FREE VS PAID PARTICIPATION */}
      <section id="packages" className={styles.sectionWhite}>
        <div className={styles.container}>
          <div className={styles.sectionHeaderCenter}>
            <span className={styles.kicker}>Participation Options</span>
            <h2 className={styles.h2}>Free Entry vs. Recognition Package</h2>
            <p className={styles.lead}>
              Every photographer competes on an equal footing. The optional recognition package strictly covers
              personalised participation keepsakes — never judging advantage.
            </p>
          </div>
          <div className={styles.packageGrid}>
            <div className={styles.packageCard}>
              <span className={styles.kicker}>Option 01</span>
              <h3 className={styles.categoryTitle}>Free Participation</h3>
              <div className={styles.packagePrice}>₹0</div>
              <p className={styles.categoryDesc}>Complete national competition access</p>
              <ul className={styles.packageList}>
                <li className={styles.packageListItem}><Check size={16} color="#166534" /> Free online registration &amp; unique ID</li>
                <li className={styles.packageListItem}><Check size={16} color="#166534" /> Up to 3 photograph submissions</li>
                <li className={styles.packageListItem}><Check size={16} color="#166534" /> Blind jury evaluation out of 100 points</li>
                <li className={styles.packageListItem}><Check size={16} color="#166534" /> Full eligibility for Top 3 Winners &amp; trophies</li>
                <li className={styles.packageListItem}><Check size={16} color="#166534" /> Full eligibility for Top 10 Finalist Merit Certificate</li>
                <li className={styles.packageListItem} style={{ color: '#8a867d' }}><X size={16} color="#991b1b" /> Does not include participation certificate</li>
                <li className={styles.packageListItem} style={{ color: '#8a867d' }}><X size={16} color="#991b1b" /> Does not include physical participation trophy</li>
              </ul>
              <Link href={`/competitions/${FTF_SLUG}/register?package=FREE`} className={styles.btnOutlineDark}>
                Register for Free
              </Link>
            </div>

            <div className={styles.packageCardHighlight}>
              <span className={styles.kickerLight}>Option 02 · Optional</span>
              <h3 className={styles.categoryTitle} style={{ color: '#fff' }}>Certificate + Trophy Package</h3>
              <div className={styles.packagePrice} style={{ color: '#e5d2a3' }}>₹{competition.packagePrice}</div>
              <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.68)', margin: 0 }}>
                {competition.packageTaxIncluded
                  ? 'Inclusive of applicable taxes · Pan-India delivery'
                  : 'Applicable taxes shown at checkout · Pan-India delivery'}
              </p>
              <ul className={styles.packageList}>
                <li className={styles.packageListItem}><Check size={16} color="#c5a059" /> Everything in Free Participation</li>
                <li className={styles.packageListItem}><Check size={16} color="#c5a059" /> Personalised digital participation certificate (PDF)</li>
                <li className={styles.packageListItem}><Check size={16} color="#c5a059" /> QR-verifiable unique Certificate ID</li>
                <li className={styles.packageListItem}><Check size={16} color="#c5a059" /> 1 physical commemorative trophy with your name</li>
                <li className={styles.packageListItem}><Check size={16} color="#c5a059" /> Tracked courier delivery within India</li>
                <li className={styles.packageListItem}><Check size={16} color="#c5a059" /> Secure server-verified Razorpay checkout</li>
              </ul>
              <Link href={`/competitions/${FTF_SLUG}/register?package=RECOGNITION_499`} className={styles.btnGold}>
                Select Recognition Package
              </Link>
            </div>
          </div>

          <div className={styles.fairNote}>
            <ShieldCheck size={17} style={{ verticalAlign: 'middle', marginRight: '8px', color: '#8b6d2e' }} />
            <strong>Fair Judging Rule:</strong> Payment NEVER influences judging, finalist selection, or winner
            selection. Judges see only anonymised entry codes. Cancellation &amp; refund terms apply for duplicate
            payments or cancellations requested before trophy production begins —{' '}
            <Link href={`/competitions/${FTF_SLUG}/rules#refund`} style={{ color: '#8b6d2e', fontWeight: 600 }}>
              read full Refund Policy
            </Link>
            .
          </div>
        </div>
      </section>

      {/* 6. AWARDS & RECOGNITION */}
      <section className={styles.section}>
        <div className={styles.container}>
          <div className={styles.sectionHeaderCenter}>
            <span className={styles.kicker}>Honours</span>
            <h2 className={styles.h2}>Awards &amp; Recognition</h2>
            <p className={styles.lead}>
              All eligible participants — Free or Paid — compete equally for Top 3 Winner awards and Top 10 Finalist
              honours.
            </p>
          </div>
          <div className={styles.awardsGrid}>
            <div className={styles.awardCardChampion}>
              <Award size={26} color="#c5a059" style={{ marginBottom: '10px' }} />
              <div className={styles.awardRank}>First Position</div>
              <h3 className={styles.awardTitle}>Frame the Fashion Champion</h3>
              <p className={styles.awardMeta}>Special Winner Trophy + Official Winner Certificate + Featured Gallery</p>
            </div>
            <div className={styles.awardCard}>
              <Award size={24} color="#8b6d2e" style={{ marginBottom: '10px' }} />
              <div className={styles.awardRank}>Second Position</div>
              <h3 className={styles.awardTitle}>First Runner-Up</h3>
              <p className={styles.awardMeta}>Special Winner Trophy + Official Winner Certificate + Featured Gallery</p>
            </div>
            <div className={styles.awardCard}>
              <Award size={24} color="#8b6d2e" style={{ marginBottom: '10px' }} />
              <div className={styles.awardRank}>Third Position</div>
              <h3 className={styles.awardTitle}>Second Runner-Up</h3>
              <p className={styles.awardMeta}>Special Winner Trophy + Official Winner Certificate + Featured Gallery</p>
            </div>
            <div className={styles.awardCard}>
              <Camera size={24} color="#8b6d2e" style={{ marginBottom: '10px' }} />
              <div className={styles.awardRank}>Positions 4–10</div>
              <h3 className={styles.awardTitle}>Top 10 Finalists</h3>
              <p className={styles.awardMeta}>Personalised Certificate of Merit issued free of charge to all finalists</p>
            </div>
          </div>
        </div>
      </section>

      {/* 7. JUDGING CRITERIA */}
      <section id="criteria" className={styles.sectionDark}>
        <div className={styles.containerNarrow}>
          <div className={styles.sectionHeaderCenter}>
            <span className={styles.kickerLight}>Blind Evaluation · 100 Points</span>
            <h2 className={styles.h2Light}>Judging Criteria</h2>
            <p className={styles.leadLight}>
              Evaluated independently by authorised jury members without access to participant names, contact details,
              or payment status.
            </p>
          </div>
          <div className={styles.criteriaList}>
            {FTF_JUDGING_CRITERIA.map((c) => (
              <div key={c.key} className={styles.criteriaItem}>
                <div className={styles.criteriaTop}>
                  <span className={styles.criteriaName}>{c.label}</span>
                  <span className={styles.criteriaPts}>{c.max} POINTS</span>
                </div>
                <div className={styles.criteriaBarTrack}>
                  <div className={styles.criteriaBarFill} style={{ width: `${(c.max / 25) * 100}%` }} />
                </div>
                <p className={styles.criteriaDesc}>{c.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. COMPETITION RULES */}
      <section className={styles.sectionWhite}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <span className={styles.kicker}>Guidelines</span>
            <h2 className={styles.h2}>Competition Rules</h2>
            <p className={styles.lead}>
              Review key rules before uploading. Full legal terms, copyright policy, and privacy disclosures are
              available on our dedicated policy page.
            </p>
          </div>
          <ul className={styles.rulesList}>
            {rulesLines.map((rule, idx) => (
              <li key={idx} className={styles.ruleItem}>
                <span className={styles.ruleIdx}>{String(idx + 1).padStart(2, '0')}</span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
          <div style={{ marginTop: '28px' }}>
            <Link href={`/competitions/${FTF_SLUG}/rules`} className={styles.btnOutlineDark}>
              Read Terms, Copyright &amp; Refund Policy
            </Link>
          </div>
        </div>
      </section>

      {/* 9. IMPORTANT DATES */}
      <section id="dates" className={styles.section}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <span className={styles.kicker}>Schedule · Asia/Kolkata (IST)</span>
            <h2 className={styles.h2}>Important Dates</h2>
            <p className={styles.lead}>
              All dates are managed centrally by the organiser. Registration and submission portals close automatically
              once their deadlines pass.
            </p>
          </div>
          <div className={styles.timelineGrid}>
            {timelineItems.map((item, idx) => (
              <div
                key={item.label}
                className={`${styles.timelineCard} ${idx === 2 ? styles.timelineCardActive : ''}`}
              >
                <div className={styles.timelineLabel}>{item.label}</div>
                <div className={styles.timelineDate}>{item.date}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. FAQ */}
      <section className={styles.sectionWhite}>
        <div className={styles.containerNarrow}>
          <div className={styles.sectionHeaderCenter}>
            <span className={styles.kicker}>Clarity</span>
            <h2 className={styles.h2}>Frequently Asked Questions</h2>
          </div>
          <EditorialFAQ faqs={FTF_FAQS} />
        </div>
      </section>

      {/* 11. REGISTRATION CTA */}
      <section className={styles.sectionDark} style={{ textAlign: 'center' }}>
        <div className={styles.containerNarrow}>
          <span className={styles.kickerLight}>Own the Frame</span>
          <h2 className={styles.h2Light} style={{ marginBottom: '18px' }}>
            Ready to Present Your Vision to India?
          </h2>
          <p className={styles.leadLight} style={{ maxWidth: '580px', margin: '0 auto 30px' }}>
            {FTF_TAGLINE} Free entry takes under two minutes, with optional keepsake upgrades available anytime before
            distribution.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '14px' }}>
            <Link href={`/competitions/${FTF_SLUG}/register`} className={styles.btnGold}>
              Register for Free <ArrowRight size={15} />
            </Link>
            <Link href={`/dashboard/competitions/${FTF_SLUG}`} className={styles.btnOutlineLight}>
              Go to Participant Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* 12. CONTACT & LEGAL */}
      <section className={styles.section} style={{ padding: '48px 0' }}>
        <div className={styles.container}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '20px' }}>
            <div>
              <div className={styles.kicker} style={{ marginBottom: '6px' }}>Organiser Contact</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' }}>
                <Mail size={16} color="#8b6d2e" />
                <a
                  href={`mailto:${competition.contactEmail || 'competitions@upgradeskills.co.in'}`}
                  style={{ color: '#0a0a0b', fontWeight: 600, textDecoration: 'none' }}
                >
                  {competition.contactEmail || 'competitions@upgradeskills.co.in'}
                </a>
              </div>
              <p style={{ fontSize: '12.5px', color: '#66635c', marginTop: '6px' }}>
                Organised by UpGradeSkills · Pan-India Online Competition · Include your Registration ID for faster support.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px', fontSize: '12.5px' }}>
              <Link href={`/competitions/${FTF_SLUG}/rules`} style={{ color: '#0a0a0b' }}>Terms &amp; Rules</Link>
              <Link href={`/competitions/${FTF_SLUG}/rules#privacy`} style={{ color: '#0a0a0b' }}>Privacy Policy</Link>
              <Link href={`/competitions/${FTF_SLUG}/rules#refund`} style={{ color: '#0a0a0b' }}>Refund Policy</Link>
              <Link href={`/competitions/${FTF_SLUG}/rules#copyright`} style={{ color: '#0a0a0b' }}>Copyright Policy</Link>
              <Link href={`/competitions/${FTF_SLUG}/results`} style={{ color: '#8b6d2e', fontWeight: 600 }}>Official Results</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
