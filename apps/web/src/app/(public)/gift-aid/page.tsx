import { ArrowUpRight } from 'lucide-react';
import { PageHero, Accent } from '@/components/layout/PageHero';
import { GivingSteps } from '@/components/giving/GivingGuide';
import { churchProfile } from '@/lib/church-profile';

export const metadata = { title: 'Gift Aid — RCCG Carlisle Prayer Chapel' };

// Gift Aid: Stewardship claims it on gifts made through Stewardship; the
// church claims it from HMRC on bank transfers declared on the Give page.
export default function GiftAidPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="GIFT AID"
        title={<>Make your gift <Accent>go further.</Accent></>}
        image={{ src: '/images/congregation-listening.jpg', alt: 'Members listening during a Sunday service', position: 'center 35%' }}
        lede="If you pay UK tax, Gift Aid adds 25p to every £1 you give, at no cost to you."
      />
      <section className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
        <div className="max-w-3xl rounded-2xl border border-ivory-line bg-white p-8 md:p-10">
          <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">HOW GIFT AID WORKS HERE</p>
          <p className="mt-3 text-[18px] text-[#3E4456]">
            <strong className="text-midnight">Giving through Stewardship:</strong> sign the Gift Aid declaration once in your Stewardship account. Stewardship adds it to every eligible gift.
          </p>
          <p className="mt-3 text-[18px] text-[#3E4456]">
            <strong className="text-midnight">Giving by bank transfer:</strong> after you give, fill in the short form on our Give page and tick Gift Aid. The church claims it from HMRC for you.
          </p>
          <a href="/give#bank" className="mt-4 inline-block border-b border-brass pb-0.5 text-[17px] font-semibold text-midnight">
            Bank transfer and Gift Aid form
          </a>
          <a
            href={churchProfile.stewardshipAccountUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-glow mt-6 inline-flex items-center gap-2 bg-brass px-6 py-3.5 text-[17px] text-midnight"
          >
            Open my Stewardship account <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
          <p className="mt-4 text-[15px] text-[#3E4456]">Let Stewardship know if you stop paying enough UK tax or move house.</p>
        </div>
        <div className="mt-10">
          <GivingSteps />
        </div>
      </section>
    </main>
  );
}
