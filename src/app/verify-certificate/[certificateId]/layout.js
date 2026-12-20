import { Playfair_Display, DM_Sans } from 'next/font/google';
import styles from '@/app/competitions/frame-the-fashion-2027/Editorial.module.css';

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

export default function VerifyCertificateLayout({ children }) {
  return <div className={`${playfair.variable} ${dmSans.variable} ${styles.shell}`}>{children}</div>;
}
