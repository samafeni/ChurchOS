import type { Metadata } from 'next';
import { Barlow, Barlow_Condensed, Cinzel, Fraunces } from 'next/font/google';
import './globals.css';

// Type system (2026 redesign), taken from the church's own printed flyers:
// a bold condensed sans for headings, a sturdy sans for reading, and an
// elegant italic serif kept for short accents only ("for all people").
const displayFont = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const sansFont = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const accentFont = Fraunces({
  subsets: ['latin'],
  weight: ['400'],
  style: ['italic'],
  variable: '--font-accent',
  display: 'swap',
});

// The church's wordmark face ("CARLISLE / PRAYER CHAPEL"), as on
// rccgcarlisle.org. Used only for the logo lockup.
const brandFont = Cinzel({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-brand',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RCCG Carlisle Prayer Chapel',
  description: 'A Spirit-filled church for all people in Carlisle, Cumbria. Sundays at Botcherby Community Centre: Solemn Service 10am, Celebration Service 11am.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${displayFont.variable} ${sansFont.variable} ${accentFont.variable} ${brandFont.variable}`}>
      <body className="bg-paper font-sans text-ink">{children}</body>
    </html>
  );
}
