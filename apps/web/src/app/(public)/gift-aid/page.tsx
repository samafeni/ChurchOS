import { ArrowUpRight } from 'lucide-react';
import { PageHero, Accent } from '@/components/layout/PageHero';
import { GivingSteps } from '@/components/giving/GivingGuide';
import { churchProfile } from '@/lib/church-profile';

export const metadata = { title: 'Gift Aid — RCCG Carlisle Prayer Chapel' };

// Gift Aid on gifts to RCCG Carlisle Prayer Chapel is claimed by Stewardship, from the
// declaration in each giver's Stewardship account. The church can't claim
// Gift Aid on payments it receives from Stewardship, so there is no church
// declaration form any more.
export default function GiftAidPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="GIFT AID"
        title={<>Make your gift <Accent>go further.</Accent></>}
        image={{ src: '/images/outing.jpg', alt: 'Church members on a summer outing', position: 'center 40%' }}
        lede="If you pay UK tax, Gift Aid adds 25p to every £1 you give, at no cost to you. It is all done in your Stewardship account."
      />
      <section className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
        <div className="max-w-3xl rounded-2xl border border-ivory-line bg-white p-8 md:p-10">
          <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">HOW GIFT AID WORKS HERE</p>
          <p className="mt-3 text-[18px] text-[#3E4456]">
            We receive all gifts through Stewardship, so Stewardship claims the Gift Aid for us. You sign one Gift Aid declaration in your Stewardship account and it is added to every eligible gift automatically. There is no separate church form to fill in.
          </p>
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
