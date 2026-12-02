import Image from 'next/image';
import Link from 'next/link';
import { churchProfile } from '@/lib/church-profile';
import { SocialRow, BrandIcon } from './SocialIcons';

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
      <div className="relative isolate overflow-hidden border-b border-ivory/10">
        <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 h-[300px] w-[640px] max-w-[140vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(200,146,42,.22),rgba(11,77,44,.12)_55%,transparent)] blur-2xl" />
        <div className="mx-auto max-w-3xl px-5 py-14 text-center md:py-16">
          <p className="text-[11px] font-semibold tracking-[0.28em] text-brass-light md:text-xs">NEW HERE?</p>
          <p className="mt-5 font-display text-[40px] font-semibold leading-[1.05] text-ivory md:text-[64px] uppercase tracking-[0.01em]">
            Your seat is waiting. <span className="font-accent italic font-normal normal-case tracking-normal text-brass-light">See you on Sunday.</span>
          </p>
          <p className="mt-5 text-ivory/65">Solemn Service 10am · Celebration Service 11am · Botcherby Community Centre</p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-7">
            <Link href="/im-new" className="btn-glow bg-brass px-8 py-4 text-[15px] text-midnight hover:bg-brass-light">
              Plan your visit
            </Link>
            <a href={churchProfile.whatsappCommunityLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 border-b border-ivory/40 pb-0.5 font-medium text-ivory">
              <BrandIcon brand="whatsapp" className="h-4 w-4 text-[#25D366]" />
              Join our WhatsApp community
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-wrap gap-10 px-5 pb-8 pt-12 md:gap-14 md:px-8 md:pt-12">
        <div className="min-w-0 flex-[2_1_380px]">
          <div className="flex items-center gap-3">
            <Image src="/images/rccg-logo.png" alt="" width={44} height={44} />
            <span className="flex flex-col leading-tight">
              <span className="text-[11px] font-semibold tracking-[0.22em] text-brass-light">RCCG CARLISLE</span>
              <span className="font-display text-xl text-ivory uppercase tracking-[0.01em]">Prayer Chapel</span>
            </span>
          </div>
          <p className="mt-4 max-w-sm text-[15px]">A Spirit-filled church for all people, in the heart of Carlisle.</p>
          <SocialRow className="mt-5" />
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
          {(['youtube', 'facebook', 'instagram', 'tiktok'] as const).map((b, i) => (
            <a key={b} href={churchProfile.socials[i].href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 text-ivory/70 hover:text-ivory">
              <BrandIcon brand={b} className="h-4 w-4" />
              {churchProfile.socials[i].label}
            </a>
          ))}
          <a href={churchProfile.linktreeUrl} target="_blank" rel="noopener noreferrer" className="text-ivory/70 hover:text-ivory">
            All links
          </a>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 border-t border-ivory/10 px-5 py-6 text-[13px] text-ivory/55 md:px-8 md:pb-10">
        <span className="flex items-center gap-3">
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
