import Link from 'next/link';
import { churchProfile } from '@/lib/church-profile';

const QUICK_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/what-we-believe', label: 'What We Believe' },
  { href: '/im-new', label: "I'm New" },
  { href: '/watch', label: 'Watch' },
  { href: '/events', label: 'Events' },
  { href: '/training', label: 'Training' },
  { href: '/prayer-request', label: 'Prayer Request' },
  { href: '/testimony', label: 'Testimony' },
  { href: '/give', label: 'Give' },
  { href: '/contact', label: 'Contact' },
];

const LEGAL_LINKS = [
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms-of-use', label: 'Terms of Use' },
];

// Every link here resolves once Phase 9 builds the remaining 12 public
// pages — until then several 404. That's expected at this point in the
// build, not a bug in this component.
export function Footer() {
  return (
    <footer className="border-t border-ink/10 bg-white pb-20 md:pb-8">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-lg font-semibold text-navy">{churchProfile.name}</p>
          <ul className="mt-2 flex flex-col gap-0.5 text-sm text-ink-soft">
            {churchProfile.serviceTimes.map((service) => (
              <li key={service.label}>
                {service.label}: {service.time}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink-soft">{churchProfile.address}</p>
          <a
            href={churchProfile.whatsappCommunityLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block text-sm font-medium text-green-700 hover:underline"
          >
            Join our WhatsApp community
          </a>
        </div>

        <nav aria-label="Site">
          <p className="text-sm font-semibold text-ink">Explore</p>
          <ul className="mt-3 flex flex-col gap-2">
            {QUICK_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm text-ink-soft hover:text-navy">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="text-sm font-semibold text-ink">{churchProfile.socialHandle}</p>
          <p className="mt-2 text-sm text-ink-soft">{churchProfile.socialPlatforms.join(' · ')}</p>
          <ul className="mt-4 flex flex-col gap-2">
            {LEGAL_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-sm text-ink-soft hover:text-navy">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-ink-faint">Charity No. {churchProfile.charityNumber}</p>
        </div>
      </div>
    </footer>
  );
}
