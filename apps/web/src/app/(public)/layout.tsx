import { Home, PlayCircle, Calendar, HandCoins } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { Footer } from '@/components/layout/Footer';
import Link from 'next/link';

const HEADER_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/watch', label: 'Watch' },
  { href: '/events', label: 'Events' },
  { href: '/training', label: 'Training' },
  { href: '/prayer-request', label: 'Prayer' },
  { href: '/contact', label: 'Contact' },
];

const MOBILE_NAV_ITEMS = [
  { href: '/', label: 'Home', icon: <Home className="h-5 w-5" /> },
  { href: '/watch', label: 'Watch', icon: <PlayCircle className="h-5 w-5" /> },
  { href: '/events', label: 'Events', icon: <Calendar className="h-5 w-5" /> },
  { href: '/give', label: 'Give', icon: <HandCoins className="h-5 w-5" /> },
];

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pb-16 md:pb-0">
      <Header links={HEADER_LINKS} action={<Link href="/give" className="rounded-full bg-ivory px-5 py-2.5 text-sm font-semibold text-midnight hover:bg-white">Give</Link>} />
      {children}
      <Footer />
      <BottomNav items={MOBILE_NAV_ITEMS} />
    </div>
  );
}
