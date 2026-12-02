import type { Metadata } from 'next';
import { Fraunces, Public_Sans } from 'next/font/google';
import './globals.css';

// Display face for hero text, sermon/event titles — warm and a little
// editorial, distinct from the sans used everywhere else. Body face is
// picked for legibility across the congregation's age range, not for
// personality — see docs/architecture for why (Phase 7 design system notes).
const displayFont = Fraunces({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const sansFont = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RCCG Carlisle Prayer Chapel',
  description: 'A Spirit-filled church for all people in Carlisle, Cumbria. Sundays at Botcherby Community Centre: Solemn Service 10am, Celebration Service 11am.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${displayFont.variable} ${sansFont.variable}`}>
      <body className="bg-paper font-sans text-ink">{children}</body>
    </html>
  );
}
