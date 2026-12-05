import { ArrowUpRight, BadgePercent, HandHeart, UserPlus } from 'lucide-react';
import { churchProfile } from '@/lib/church-profile';

// How to give at RCCG Carlisle Prayer Chapel: every gift goes through the member's own
// Stewardship Giving Account. Stewardship keeps their giving history and
// claims Gift Aid for them, so neither happens on this site.
const STEPS = [
  {
    icon: UserPlus,
    title: 'Open your free Stewardship account',
    body: 'Sign up online or in the Stewardship Giving app. It takes about ten minutes, and it is where you will see all your giving.',
    cta: { label: 'Create my account', href: churchProfile.stewardshipAccountUrl },
  },
  {
    icon: BadgePercent,
    title: 'Tick Gift Aid if you pay UK tax',
    body: 'Sign the Gift Aid declaration in your Stewardship account. Stewardship adds 25% to every eligible gift, at no cost to you.',
  },
  {
    icon: HandHeart,
    title: 'Give to RCCG Carlisle Prayer Chapel',
    body: 'Choose One-off or Monthly and how to pay, then pick the Project fund your gift is for: Tithe, Offering, Thanksgiving Offering, Seed of Faith, Building Fund or another project.',
    cta: { label: 'Give to RCCG Carlisle Prayer Chapel', href: churchProfile.stewardshipGivingUrl },
  },
] as const;

export function GivingSteps({ compact = false }: { compact?: boolean }) {
  return (
    <ol className={`grid gap-4 ${compact ? 'md:grid-cols-3' : 'md:grid-cols-3 md:gap-6'}`}>
      {STEPS.map((step, i) => (
        <li key={step.title} className="flex flex-col rounded-2xl border border-ivory-line bg-white p-6 md:p-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-midnight font-display text-[18px] font-semibold text-ivory">{i + 1}</span>
            <step.icon className="h-6 w-6 text-brass-dark" aria-hidden />
          </div>
          <p className="mt-4 font-display text-[22px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight">{step.title}</p>
          <p className="mt-2 flex-1 text-[16px] text-[#3E4456]">{step.body}</p>
          {'cta' in step && step.cta && (
            <a
              href={step.cta.href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 self-start border-b border-brass pb-0.5 text-[16px] font-semibold text-midnight"
            >
              {step.cta.label} <ArrowUpRight className="h-4 w-4" aria-hidden />
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}

export const GIVING_FAQ: [string, string][] = [
  ['Which fund do I choose?', 'On the Stewardship form, under Project fund: Tithe, Offering, Thanksgiving Offering, Seed of Faith, Building Fund, Special Giving, Good Women Donations, or General funds if you are not sure.'],
  ['How can I pay?', 'From your Stewardship balance, by Direct Debit, debit or credit card, Apple Pay or Google Pay. You can also give once as a guest without an account.'],
  ['Is it safe?', 'Stewardship is a UK Christian charity that has handled church giving for decades. Your bank details stay with them, never with us.'],
  ['Is there a fee?', 'Stewardship takes a small fee (about 3.5%) to run the service. With Gift Aid added, your gift still goes further than giving by cash.'],
  ['Can I see what I have given?', 'Yes. Your full giving history and Gift Aid are in your Stewardship account and app.'],
  ['Can I give by bank transfer instead?', 'Yes. Use the church bank details on this page, then fill in the short form so we can match your gift.'],
  ['I live outside the UK.', 'Regular giving through Stewardship needs a UK bank account. You can give by bank transfer from anywhere.'],
  ['How does Gift Aid work?', 'Giving through Stewardship: tick Gift Aid in your Stewardship account and Stewardship claims it. Giving by bank transfer: tick Gift Aid on our form and the church claims it from HMRC.'],
];
