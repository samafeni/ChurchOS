import Image from 'next/image';
import Link from 'next/link';
import { churchProfile } from '@/lib/church-profile';

const EXPLORE = [
  { href: '/about', label: 'About' },
  { href: '/what-we-believe', label: 'What we believe' },
  { href: '/watch', label: 'Watch' },
  { href: '/events', label: 'Events' },
  { href: '/training', label: 'Training' },
  { href: '/clean-carlisle', label: 'Clean Carlisle' },
  { href: '/give', label: 'Give' },
];

export function Footer() {
  return (
    <footer className="bg-midnight-deep pb-20 text-ivory/70 md:pb-0">
      <div className="mx-auto flex max-w-7xl flex-wrap gap-10 px-5 pb-10 pt-16 md:gap-14 md:px-8 md:pt-24">
        <div className="min-w-0 flex-[2_1_380px]">
          <p className="font-display text-[32px] font-light leading-tight text-ivory md:text-[44px]">
            New here? We would
            <br />
            <span className="italic text-brass-light">love to meet you.</span>
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-7">
            <Link href="/im-new" className="rounded-full bg-brass px-7 py-3.5 text-[15px] font-semibold text-midnight hover:bg-brass-light">
              Plan your visit
            </Link>
            <a
              href={churchProfile.whatsappCommunityLink}
              target="_blank"
              rel="noopener noreferrer"
              className="border-b border-ivory/40 pb-0.5 font-medium text-ivory"
            >
              Join our WhatsApp community
            </a>
          </div>
        </div>

        <div className="flex min-w-0 flex-[1_1_160px] flex-col gap-2.5 text-[15px]">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.22em] text-brass-light">VISIT</p>
          <span>Botcherby Community Centre</span>
          <span>Victoria Road, Carlisle</span>
          <span>CA1 2UE</span>
          <a href={`mailto:${churchProfile.email}`} className="mt-2 text-ivory/70 underline hover:text-ivory">
            {churchProfile.email}
          </a>
        </div>

        <nav aria-label="Footer" className="flex min-w-0 flex-[1_1_160px] flex-col gap-2.5 text-[15px]">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.22em] text-brass-light">EXPLORE</p>
          {EXPLORE.map((l) => (
            <Link key={l.href} href={l.href} className="text-ivory/70 hover:text-ivory">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex min-w-0 flex-[1_1_160px] flex-col gap-2.5 text-[15px]">
          <p className="mb-2 text-[11px] font-semibold tracking-[0.22em] text-brass-light">FOLLOW</p>
          {churchProfile.socials.map((x) => (
            <a key={x.label} href={x.href} target="_blank" rel="noopener noreferrer" className="text-ivory/70 hover:text-ivory">
              {x.label}
            </a>
          ))}
          <a href={churchProfile.linktreeUrl} target="_blank" rel="noopener noreferrer" className="text-ivory/70 hover:text-ivory">
            All links
          </a>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-ivory/10 px-5 py-6 text-[13px] text-ivory/55 md:px-8 md:pb-10">
        <span className="flex items-center gap-3">
          <Image src="/images/rccg-logo.png" alt="" width={28} height={28} />
          A parish of The Redeemed Christian Church of God · Registered charity {churchProfile.charityNumber}
        </span>
        <span>
          <Link href="/privacy-policy" className="underline hover:text-ivory">Privacy</Link> ·{' '}
          <Link href="/terms-of-use" className="underline hover:text-ivory">Terms</Link>
        </span>
      </div>
    </footer>
  );
}
