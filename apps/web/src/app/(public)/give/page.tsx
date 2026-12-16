import { ArrowUpRight } from 'lucide-react';
import { PageHero, Accent } from '@/components/layout/PageHero';
import { churchProfile } from '@/lib/church-profile';
import { GlowCard } from '@/components/ui/GlowCard';
import { GIVING_FAQ, GivingSteps } from '@/components/giving/GivingGuide';
import { BankDetails, BankTransferForm } from '@/components/giving/BankTransferForm';
import { Landmark, HandHeart } from 'lucide-react';
import { church } from '@churchos/church-config';
import { site } from '@/churches';

export const metadata = { title: `Give — ${church.name}` };

const WAYS = [
  {
    eyebrow: 'TITHES & OFFERINGS',
    title: 'Give to the work of the church',
    body: `Your regular tithes and offerings sustain worship, prayer, outreach and care for families across ${site.givingReach}.`,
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
].filter((w) => w.href); // no Building Fund card for a church without one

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
        image={site.heroes.give}
        lede="Give your tithes, offerings and gifts in the way that suits you: through Stewardship, or straight to our bank account."
      />

      <section className="mx-auto max-w-7xl px-5 pt-14 md:px-8 md:pt-20">
        <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">TWO WAYS TO GIVE</p>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <a href="#stewardship" className="group flex flex-col gap-3 rounded-2xl border border-ivory-line bg-white p-7 hover:border-brass">
            <HandHeart className="h-8 w-8 text-brass-dark" aria-hidden />
            <p className="font-display text-[26px] font-semibold uppercase leading-tight text-midnight">1. Through Stewardship</p>
            <p className="text-[16px] text-[#3E4456]">Card, Direct Debit, Apple Pay or Google Pay. Stewardship keeps your giving history and claims Gift Aid for you.</p>
            <span className="mt-auto text-[16px] font-semibold text-forest group-hover:underline">How to set it up ↓</span>
          </a>
          <a href="#bank" className="group flex flex-col gap-3 rounded-2xl bg-midnight p-7 text-ivory">
            <Landmark className="h-8 w-8 text-brass-light" aria-hidden />
            <p className="font-display text-[26px] font-semibold uppercase leading-tight">2. By bank transfer</p>
            <p className="text-[16px] text-ivory/75">Pay straight into the church account from your banking app, then tell us about it so we can add Gift Aid.</p>
            <span className="mt-auto text-[16px] font-semibold text-brass-light group-hover:underline">Bank details ↓</span>
          </a>
        </div>
      </section>

      <section id="stewardship" className="mx-auto max-w-7xl scroll-mt-24 px-5 pt-14 md:px-8 md:pt-20">
        <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">OPTION 1 · STEWARDSHIP</p>
        <h2 className="mt-2 font-display text-[34px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight md:text-[44px]">Three simple steps</h2>
        <div className="mt-8">
          <GivingSteps />
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-5 py-14 md:grid-cols-2 md:px-8 md:py-20">
        {WAYS.map((w, i) => (
          <GlowCard key={w.eyebrow} href={w.href} external tone={i === 0 ? 'navy' : 'green'} fill={i === 0 ? church.theme.midnight : church.theme.forest} bodyClassName="min-h-[240px] justify-between p-8 text-ivory md:p-11">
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

      <section id="bank" className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-14 md:px-8 md:pb-20">
        <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">OPTION 2 · BANK TRANSFER</p>
        <h2 className="mt-2 font-display text-[34px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight md:text-[44px]">Give from your bank</h2>
        <div className="mt-8 grid gap-6 lg:grid-cols-[2fr_3fr]">
          <div className="flex flex-col gap-4 self-start rounded-2xl bg-midnight p-7 text-ivory">
            <p className="text-[17px] text-ivory/80">Pay into this account from your banking app. Use your name and the fund (for example &ldquo;SMITH TITHE&rdquo;) as the reference.</p>
            <BankDetails />
            <p className="text-[15px] text-ivory/70">Then fill in the form so we can match your gift and, if you pay UK tax, claim Gift Aid on it.</p>
          </div>
          <BankTransferForm />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        <div className="grid gap-8 rounded-2xl border border-ivory-line bg-white p-8 md:grid-cols-[1fr_2fr] md:p-10">
          <div>
            <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">QUESTIONS</p>
            <p className="mt-3 font-display text-2xl uppercase tracking-[0.01em] text-midnight">Good to know</p>
            <p className="mt-3 text-[#3E4456]">Need a hand setting up? Ask the protocol team on Sunday and we&apos;ll walk you through it.</p>
            {churchProfile.linktreeUrl ? (
              <a href={churchProfile.linktreeUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-block border-b border-brass pb-0.5 font-medium text-midnight">
                All our links
              </a>
            ) : null}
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
