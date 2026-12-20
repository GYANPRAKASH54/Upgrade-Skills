import { Playfair_Display, DM_Sans } from 'next/font/google';
import styles from './Editorial.module.css';

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-ftf-serif',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ftf-sans',
});

export const metadata = {
  title: {
    default: 'Frame the Fashion 2027 — National Fashion Photography Competition',
    template: '%s | Frame the Fashion 2027 | UpGradeSkills',
  },
  description:
    'Capture the Style. Create the Story. Own the Frame. Participate free in UpGradeSkills’ Pan-India online fashion photography competition across 4 editorial categories.',
  openGraph: {
    title: 'Frame the Fashion 2027 — UpGradeSkills',
    description:
      'National Online Fashion Photography Competition. Free Participation | Optional ₹499 Recognition Package | Pan India.',
    images: ['/images/ftf2027/hero-editorial.jpg'],
  },
};

export default function FTFLayout({ children }) {
  return <div className={`${playfair.variable} ${dmSans.variable} ${styles.shell}`}>{children}</div>;
}
