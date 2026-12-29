import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import { AppServiceWorker } from '@/components/app/AppServiceWorker';

// Type system (2026 redesign), taken from the church's own printed flyers:
// a bold condensed sans for headings, a sturdy sans for reading, and an
// elegant italic serif kept for short accents only ("for all people").
// The font files live in src/fonts (SIL Open Font License, via Fontsource)
// so the build never depends on Google Fonts being reachable.
const displayFont = localFont({
  src: [
    { path: '../fonts/barlow-condensed-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/barlow-condensed-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/barlow-condensed-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-display',
  display: 'swap',
});

const sansFont = localFont({
  src: [
    { path: '../fonts/barlow-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/barlow-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/barlow-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/barlow-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-sans',
  display: 'swap',
});

const accentFont = localFont({
  src: [{ path: '../fonts/fraunces-latin-400-italic.woff2', weight: '400', style: 'italic' }],
  variable: '--font-accent',
  display: 'swap',
});

// The church's wordmark face ("CARLISLE / PRAYER CHAPEL"), as on
// rccgcarlisle.org. Used only for the logo lockup.
const brandFont = localFont({
  src: [
    { path: '../fonts/cinzel-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/cinzel-latin-500-normal.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-brand',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RCCG Carlisle Prayer Chapel',
  description: 'A Spirit-filled church for all people in Carlisle, Cumbria. Sundays at Botcherby Community Centre: Solemn Service 10am, Celebration Service 11am.',
  applicationName: 'RCCG Carlisle',
  // Installed on an iPhone home screen: opens full screen like an app.
  appleWebApp: { capable: true, title: 'RCCG Carlisle', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#0E1E45',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${displayFont.variable} ${sansFont.variable} ${accentFont.variable} ${brandFont.variable}`}>
      <body className="bg-paper font-sans text-ink">
        <ToastProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
          <AppServiceWorker />
        </ToastProvider>
      </body>
    </html>
  );
}
