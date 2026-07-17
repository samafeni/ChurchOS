import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RCCG Carlisle Prayer Chapel',
  description: '...a church for all people',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
