import { ArrowUpRight } from 'lucide-react';
import { PageHero, Accent } from '@/components/layout/PageHero';
import { churchProfile } from '@/lib/church-profile';
import { GlowCard } from '@/components/ui/GlowCard';
import { GIVING_FAQ, GivingSteps } from '@/components/giving/GivingGuide';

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
        lede="All giving at RCCG Carlisle Prayer Chapel, including tithes, offerings and projects, goes through your own Stewardship account. Here is how to set it up."
      />

      <section className="mx-auto max-w-7xl px-5 pt-14 md:px-8 md:pt-20">
        <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">HOW TO GIVE</p>
        <h2 className="mt-2 font-display text-[34px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight md:text-[44px]">Three simple steps</h2>
        <div className="mt-8">
          <GivingSteps />
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-14 md:grid-cols-2 md:px-8 md:py-20">
        {WAYS.map((w, i) => (
          <GlowCard key={w.eyebrow} href={w.href} external tone={i === 0 ? 'navy' : 'green'} fill={i === 0 ? '#0E1E45' : '#0B4D2C'} bodyClassName="min-h-[240px] justify-between p-8 text-ivory md:p-11">
            <div>
              <p className="text-[14px] font-semibold tracking-[0.22em] text-brass-light">{w.eyebrow}</p>
              <p className="mt-4 font-display text-[30px] font-semibold uppercase leading-tight tracking-[0.01em] md:text-[36px]">{w.title}</p>
              <p className="mt-4 max-w-md text-ivory/75">{w.body}</p>
            </div>
            <span className="btn-square mt-8 gap-3 self-start bg-ivory px-6 py-3.5 text-[17px] text-midnight">
              {w.cta}
              <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </span>
          </GlowCard>
        ))}
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        <div className="grid gap-8 rounded-2xl border border-ivory-line bg-white p-8 md:grid-cols-[1fr_2fr] md:p-10">
          <div>
            <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">QUESTIONS</p>
            <p className="mt-3 font-display text-2xl uppercase tracking-[0.01em] text-midnight">Good to know</p>
            <p className="mt-3 text-[#3E4456]">Need a hand setting up? Ask the protocol team on Sunday and we&apos;ll walk you through it.</p>
            <a href={churchProfile.linktreeUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block border-b border-brass pb-0.5 font-medium text-midnight">
              All our links
            </a>
          </div>
          <dl className="divide-y divide-ivory-line">
            {GIVING_FAQ.map(([q, a]) => (
              <div key={q} className="py-4 first:pt-0 last:pb-0">
                <dt className="font-semibold text-midnight">{q}</dt>
                <dd className="mt-1 text-[#3E4456]">{a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </main>
  );
}
