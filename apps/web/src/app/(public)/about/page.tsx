import Image from 'next/image';
import Link from 'next/link';
import { PageHero, Accent, SectionTitle } from '@/components/layout/PageHero';

export const metadata = { title: 'About — RCCG Carlisle Prayer Chapel' };

const VISION = [
  'To make heaven.',
  'To take as many people as possible with us.',
  'To have a member of RCCG in every family of all nations.',
];

const MISSION = [
  'To accomplish No. 1 above, holiness will be our lifestyle.',
  'We will plant churches on every street, in every city, town and community in all nations of the world.',
  'We will pursue these objectives until all nations of the world are reached for Jesus Christ.',
];

export default function AboutPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="OUR STORY"
        title={
          <>
            A house of prayer <Accent>for all people.</Accent>
          </>
        }
        lede="RCCG Carlisle Prayer Chapel was founded on 18th June 2023, a mustard seed planted in the heart of Cumbria."
        image={{ src: '/images/worship.jpg', alt: 'Members worshipping together at Botcherby Community Centre', position: '60% center' }}
      />

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 md:px-8 md:py-14 lg:grid-cols-2 lg:gap-20">
        <figure className="overflow-hidden rounded-2xl bg-white shadow-[0_40px_80px_-50px_rgba(14,30,69,.45)] ring-1 ring-ivory-line">
          <div className="relative aspect-[5/4]">
            <Image src="/images/pastors-couple-white.jpg" alt="Pastor Samuel Afeni and Pastor Christabel Afeni" fill sizes="(min-width: 1024px) 600px, 100vw" className="object-cover object-bottom" />
          </div>
        </figure>
        <div>
          <SectionTitle eyebrow="OUR PASTORS" title={<>Pastor Samuel &amp; <br />Pastor Christabel Afeni</>} />
          <div className="my-8 h-px w-14 bg-brass" />
          <p className="text-[17px] leading-relaxed text-[#3E4456]">
            Two decades in ministry together, and the founding pastors of RCCG Carlisle Prayer Chapel. They are blessed with three children: Sampraise, Sampeace and Samprecious.
          </p>
        </div>
      </section>

      {/* Vision & mission — wording as on the church's own banner. */}
      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl bg-forest p-8 text-ivory md:p-12">
            <p className="text-xs font-semibold tracking-[0.28em] text-brass-light">OUR VISION</p>
            <ol className="mt-8 flex flex-col">
              {VISION.map((v, i) => (
                <li key={v} className="flex gap-5 border-t border-ivory/15 py-5 first:border-t-0 first:pt-0">
                  <span className="font-display text-sm text-brass-light">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-display text-[22px] font-medium leading-snug md:text-[26px]">{v}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-2xl border border-ivory-line bg-white p-8 md:p-12">
            <p className="text-xs font-semibold tracking-[0.28em] text-forest">OUR MISSION</p>
            <ol className="mt-8 flex flex-col">
              {MISSION.map((m, i) => (
                <li key={m} className="flex gap-5 border-t border-ivory-line py-5 first:border-t-0 first:pt-0">
                  <span className="font-display text-sm text-brass-dark">{String(i + 1).padStart(2, '0')}</span>
                  <span className="text-[17px] leading-relaxed text-midnight">{m}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <figure className="mt-12 text-center">
          <blockquote className="font-accent text-[26px] font-normal italic leading-snug text-midnight md:text-[34px]">
            &ldquo;Jesus Christ the same yesterday, and today, and forever.&rdquo;
          </blockquote>
          <figcaption className="mt-3 text-xs font-semibold tracking-[0.24em] text-brass-dark">HEBREWS 13:8</figcaption>
        </figure>
      </section>

      <section className="bg-midnight text-ivory">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-14 md:grid-cols-2 md:px-8 md:py-14 md:gap-20">
          <div>
            <p className="text-xs font-semibold tracking-[0.28em] text-brass-light">OUR LOCAL VISION</p>
            <p className="mt-6 font-display text-[28px] font-medium leading-[1.3] md:text-[38px]">
              To fulfil the RCCG vision here in Carlisle: a house of prayer for all nations, raising leaders for <span className="font-accent italic font-normal normal-case tracking-normal text-brass-light">ministry and the marketplace.</span>
            </p>
          </div>
          <div className="flex flex-col justify-end">
            <p className="text-xs font-semibold tracking-[0.28em] text-brass-light">THE RCCG NETWORK</p>
            <p className="mt-6 text-[17px] leading-relaxed text-ivory/75">
              The Redeemed Christian Church of God is a global family present in 196+ countries, under the leadership of the General Overseer, Pastor E.A. Adeboye.
            </p>
            <Link href="/what-we-believe" className="mt-8 self-start border-b border-ivory/40 pb-0.5 font-medium text-ivory">
              What we believe
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ['/images/baptism.jpg', 'A newly baptised member with friends from the church', 'center 30%'],
            ['/images/sunday-service.jpg', 'Members listening during a Sunday service', 'center 35%'],
            ['/images/outing.jpg', 'Church members on a summer outing by a lake', 'center'],
          ].map(([src, alt, pos]) => (
            <div key={src} className="relative h-72 overflow-hidden rounded-2xl md:h-96">
              <Image src={src} alt={alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" style={{ objectPosition: pos }} />
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-6">
          <p className="font-display text-[28px] font-semibold text-midnight md:text-[36px] uppercase tracking-[0.01em]">
            Come and see. <span className="font-accent italic font-normal normal-case tracking-normal text-brass-dark">You belong here.</span>
          </p>
          <Link href="/im-new" className="btn-square bg-midnight px-7 py-4 text-[15px] font-semibold text-ivory">
            Plan your visit
          </Link>
        </div>
      </section>
    </main>
  );
}
