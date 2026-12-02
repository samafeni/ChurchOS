import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { PageHero, Accent } from '@/components/layout/PageHero';
import { churchProfile } from '@/lib/church-profile';

export const metadata = { title: 'Give — RCCG Carlisle Prayer Chapel' };

const WAYS = [
  {
    eyebrow: 'TITHES & OFFERINGS',
    title: 'Give to the work of the church',
    body: 'Your regular tithes and offerings sustain worship, prayer, outreach and care for families across Carlisle.',
    cta: 'Give via Stewardship',
    href: churchProfile.stewardshipGivingUrl,
    tone: 'bg-midnight text-ivory',
  },
  {
    eyebrow: 'BUILDING FUND',
    title: 'Help build our permanent home',
    body: 'Every gift brings us closer to a church building of our own, a place to gather, pray and serve the city.',
    cta: 'Support the Building Fund',
    href: churchProfile.buildingFundUrl,
    tone: 'bg-forest text-ivory',
  },
];

export default function GivePage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="GENEROSITY"
        title={
          <>
            Together, we build <Accent>for tomorrow.</Accent>
          </>
        }
        image={{ src: '/images/hero-lake.jpg', alt: 'The church family together at a summer picnic', position: 'center 60%' }}
        lede="Giving is handled securely by Stewardship, a UK Christian charity. Choose where your gift goes; it takes about two minutes."
      />

      <section className="mx-auto grid max-w-7xl gap-5 px-5 py-14 md:grid-cols-2 md:px-8 md:py-20">
        {WAYS.map((w) => (
          <a
            key={w.eyebrow}
            href={w.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`group flex min-h-[240px] flex-col justify-between rounded-2xl p-8 transition hover:-translate-y-0.5 md:p-11 ${w.tone}`}
          >
            <div>
              <p className="text-xs font-semibold tracking-[0.22em] text-brass-light">{w.eyebrow}</p>
              <p className="mt-4 font-display text-[30px] font-semibold leading-tight md:text-[36px] uppercase tracking-[0.01em]">{w.title}</p>
              <p className="mt-4 max-w-md text-ivory/75">{w.body}</p>
            </div>
            <span className="mt-10 btn-square gap-3 self-start bg-ivory px-6 py-3.5 text-[15px] font-semibold text-midnight">
              {w.cta}
              <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </a>
        ))}
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        <div className="grid gap-px overflow-hidden rounded-2xl border border-ivory-line bg-ivory-line md:grid-cols-2">
          <div className="bg-white p-8 md:p-10">
            <p className="text-xs font-semibold tracking-[0.22em] text-forest">GIFT AID</p>
            <p className="mt-3 font-display text-2xl text-midnight uppercase tracking-[0.01em]">Add 25% at no cost to you</p>
            <p className="mt-3 text-[#3E4456]">If you pay UK tax, a one-off declaration lets us claim an extra 25p for every £1 you give.</p>
            <Link href="/gift-aid" className="mt-6 inline-block border-b border-brass pb-0.5 font-medium text-midnight">
              Make a Gift Aid declaration
            </Link>
          </div>
          <div className="bg-white p-8 md:p-10">
            <p className="text-xs font-semibold tracking-[0.22em] text-forest">ALL LINKS</p>
            <p className="mt-3 font-display text-2xl text-midnight uppercase tracking-[0.01em]">Everything in one place</p>
            <p className="mt-3 text-[#3E4456]">Giving, our WhatsApp community, Zoom meetings and the new members form.</p>
            <a href={churchProfile.linktreeUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block border-b border-brass pb-0.5 font-medium text-midnight">
              Open our Linktree
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
