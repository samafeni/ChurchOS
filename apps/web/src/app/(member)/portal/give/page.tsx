import { ArrowUpRight } from 'lucide-react';
import { Container } from '@/components/ui';
import { GIVING_FAQ, GivingSteps } from '@/components/giving/GivingGuide';
import { churchProfile } from '@/lib/church-profile';
import { BankDetails, BankTransferForm } from '@/components/giving/BankTransferForm';
import { church } from '@churchos/church-config';

// Two ways to give: the member's own Stewardship account (which also holds
// their history and Gift Aid), or a bank transfer they then tell us about.
export default function MyGivingPage() {
  return (
    <Container className="flex flex-col gap-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Giving</h1>
          <p className="mt-1 max-w-2xl text-[15px] text-ink-soft">
            Give through your Stewardship account, or by bank transfer straight to the church.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href={churchProfile.stewardshipAccountUrl} target="_blank" rel="noopener noreferrer" className="btn-square inline-flex items-center gap-2 border border-midnight/20 px-5 py-3 text-[16px] text-midnight hover:border-midnight/50">
            My Stewardship account <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
          <a href={churchProfile.stewardshipGivingUrl} target="_blank" rel="noopener noreferrer" className="btn-glow inline-flex items-center gap-2 bg-brass px-5 py-3 text-[16px] text-midnight">
            Give to {church.name} <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </div>

      <GivingSteps compact />

      <section className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <div className="flex flex-col gap-4 self-start rounded-2xl bg-midnight p-6 text-ivory">
          <h2 className="font-display text-xl font-semibold uppercase">Or by bank transfer</h2>
          <BankDetails />
          <p className="text-[15px] text-ivory/70">Then tell us about your gift, so we can match it and claim Gift Aid if you pay UK tax.</p>
        </div>
        <BankTransferForm />
      </section>

      <section className="rounded-2xl border border-ivory-line bg-white p-6 md:p-8">
        <h2 className="font-display text-lg font-semibold text-ink">Good to know</h2>
        <dl className="mt-3 divide-y divide-ivory-line">
          {GIVING_FAQ.map(([q, a]) => (
            <div key={q} className="py-3">
              <dt className="font-semibold text-midnight">{q}</dt>
              <dd className="mt-1 text-[15px] text-[#3E4456]">{a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Container>
  );
}
