import Link from 'next/link';
import { Logo } from './Logo';
import { churchProfile } from '@/lib/church-profile';
import { SocialRow, BrandIcon } from './SocialIcons';
import { site } from '@/churches';

const EXPLORE = [
  { href: '/about', label: 'About' },
  { href: '/what-we-believe', label: 'What we believe' },
  { href: '/watch', label: 'Watch' },
  { href: '/events', label: 'Events' },
  { href: '/training', label: 'Training' },
  ...site.exploreExtra,
  { href: '/prayer-request', label: 'Prayer' },
  { href: '/testimony', label: 'Testimony' },
  { href: '/feedback', label: 'Feedback' },
  { href: '/give', label: 'Give' },
];

const label = 'text-[14px] font-semibold tracking-[0.22em] text-brass-light';

export function Footer() {
  return (
    <footer className="bg-midnight-deep pb-20 text-[17px] text-ivory/75 md:pb-0">
      {/* Closing invitation — one slim strip */}
      <div className="relative isolate overflow-hidden border-b border-ivory/10">
        <div aria-hidden className="absolute -left-20 top-1/2 -z-10 h-[220px] w-[520px] -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(200,146,42,.2),transparent)] blur-2xl" />
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-9 md:flex-row md:items-center md:justify-between md:px-8 md:py-10">
          <div>
            <p className="font-display text-[32px] font-semibold uppercase leading-none tracking-[0.01em] text-ivory md:text-[40px]">
              Your seat is waiting. <span className="font-accent font-normal normal-case italic tracking-normal text-brass-light">See you on Sunday.</span>
            </p>
            <p className="mt-2 text-ivory/70">{site.footer.sundayLine}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-5">
            <Link href="/im-new" className="btn-glow bg-brass px-7 py-3.5 text-[17px] text-midnight hover:bg-brass-light">
              Plan your visit
            </Link>
            {churchProfile.whatsappCommunityLink ? (
              <a href={churchProfile.whatsappCommunityLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 border-b border-ivory/40 pb-0.5 font-medium text-ivory">
                <BrandIcon brand="whatsapp" className="h-[18px] w-[18px] text-[#25D366]" />
                WhatsApp community
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {/* Footer columns */}
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-10 md:grid-cols-[1.3fr_1fr_1.3fr] md:gap-12 md:px-8">
        <div>
          <Logo size="sm" />
          <p className="mt-4 max-w-xs">{site.footer.blurb}</p>
          <SocialRow className="mt-5" />
        </div>

        <div className="flex flex-col gap-2">
          <p className={`${label} mb-2`}>VISIT</p>
          {site.footer.visitLines.map((line) => (
            <span key={line}>{line}</span>
          ))}
          <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className="text-ivory underline-offset-4 hover:underline">
            Get directions
          </a>
          <a href={`mailto:${churchProfile.email}`} className="mt-1 text-ivory/75 underline underline-offset-4 hover:text-ivory">
            {churchProfile.email}
          </a>
        </div>

        <nav aria-label="Footer">
          <p className={`${label} mb-4`}>EXPLORE</p>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
            {EXPLORE.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-ivory">
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              {churchProfile.linktreeUrl ? (
                <a href={churchProfile.linktreeUrl} target="_blank" rel="noopener noreferrer" className="hover:text-ivory">
                  All links
                </a>
              ) : null}
            </li>
          </ul>
        </nav>
      </div>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-ivory/10 px-5 py-5 text-[15px] text-ivory/60 md:px-8">
        <span>A parish of The Redeemed Christian Church of God · Registered charity {churchProfile.charityNumber}</span>
        <span>
          <Link href="/privacy-policy" className="underline hover:text-ivory">Privacy</Link> ·{' '}
          <Link href="/terms-of-use" className="underline hover:text-ivory">Terms</Link>
        </span>
      </div>
    </footer>
  );
}
