import Image from 'next/image';
import Link from 'next/link';
import { PageHero, Accent, SectionTitle } from '@/components/layout/PageHero';
import { PastorsPortrait } from '@/components/layout/PastorsPortrait';
import { church, site } from '@/churches';

export const metadata = { title: `About — ${church.name}` };

const about = site.about;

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
        title={about.title}
        lede={about.lede}
        image={about.image}
      />

      {/* Story — from the church's own About page */}
      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[1fr_1.3fr] lg:gap-16">
        <SectionTitle eyebrow="HOW IT BEGAN" title={about.storyTitle} />
        <div className="flex flex-col gap-5 text-[19px] leading-relaxed text-[#3E4456]">
          {about.story}
        </div>
      </section>

      {/* Lead pastors */}
      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        <div className="grid items-end overflow-hidden rounded-2xl border border-ivory-line bg-white lg:grid-cols-[1fr_1.1fr]">
          <PastorsPortrait className="h-full" />
          <div className="self-center px-6 py-8 lg:px-12 lg:py-12">
            <SectionTitle eyebrow={church.pastors.signatories.length > 1 ? 'YOUR LEAD PASTORS' : 'YOUR LEAD PASTOR'} title={about.pastorsTitle} />
            <div className="my-6 h-0.5 w-12 bg-brass" />
            <div className="flex flex-col gap-4 text-[19px] leading-relaxed text-[#3E4456]">
              {about.pastorsBio}
            </div>
            {about.pastorsQuote ? <p className="mt-6 font-accent text-[22px] italic text-brass-dark">&ldquo;{about.pastorsQuote}&rdquo;</p> : null}
          </div>
        </div>
      </section>

      <section className="bg-midnight text-ivory">
        <div className="mx-auto grid max-w-7xl items-end gap-10 px-5 py-14 md:grid-cols-2 md:gap-16 md:px-8 md:py-16">
          <div>
            <p className="text-[14px] font-semibold tracking-[0.24em] text-brass-light">PART OF SOMETHING BIGGER</p>
            <p className="mt-4 font-display text-[32px] font-semibold uppercase leading-[1.05] tracking-[0.01em] md:text-[42px]">
              One family in <span className="font-accent font-normal normal-case italic tracking-normal text-brass-light">over 190 nations</span>
            </p>
          </div>
          <div>
            <p className="text-[19px] leading-relaxed text-ivory/80">
              {church.name} is part of the Redeemed Christian Church of God, a global movement under the leadership of the General Overseer, Pastor E.A. Adeboye. This is what drives everything we do.
            </p>
            <Link href="/what-we-believe" className="mt-6 inline-block border-b border-ivory/40 pb-0.5 font-semibold text-ivory">
              What we believe
            </Link>
          </div>
        </div>
      </section>

      {/* Vision & mission — wording as on the church's own banner. */}
      <section className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl bg-forest p-8 text-ivory md:p-12">
            <p className="text-[14px] font-semibold tracking-[0.28em] text-brass-light">OUR VISION</p>
            <ol className="mt-8 flex flex-col">
              {VISION.map((v, i) => (
                <li key={v} className="flex gap-5 border-t border-ivory/15 py-5 first:border-t-0 first:pt-0">
                  <span className="font-display text-[15px] text-brass-light">{String(i + 1).padStart(2, '0')}</span>
                  <span className="font-display text-[22px] font-medium leading-snug md:text-[26px]">{v}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-2xl border border-ivory-line bg-white p-8 md:p-12">
            <p className="text-[14px] font-semibold tracking-[0.28em] text-forest">OUR MISSION</p>
            <ol className="mt-8 flex flex-col">
              {MISSION.map((m, i) => (
                <li key={m} className="flex gap-5 border-t border-ivory-line py-5 first:border-t-0 first:pt-0">
                  <span className="font-display text-[15px] text-brass-dark">{String(i + 1).padStart(2, '0')}</span>
                  <span className="text-[19px] leading-relaxed text-midnight">{m}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <figure className="mt-12 text-center">
          <blockquote className="font-accent text-[26px] font-normal italic leading-snug text-midnight md:text-[34px]">
            &ldquo;Jesus Christ the same yesterday, and today, and forever.&rdquo;
          </blockquote>
          <figcaption className="mt-3 text-[14px] font-semibold tracking-[0.24em] text-brass-dark">HEBREWS 13:8</figcaption>
        </figure>
      </section>


      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        {about.photos.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-3">
          {about.photos.map(([src, alt, pos]) => (
            <div key={src} className="relative h-72 overflow-hidden rounded-2xl md:h-96">
              <Image src={src} alt={alt} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" style={{ objectPosition: pos }} />
            </div>
          ))}
        </div>
        ) : null}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-6">
          <p className="font-display text-[28px] font-semibold text-midnight md:text-[36px] uppercase tracking-[0.01em]">
            Come and be <span className="font-accent italic font-normal normal-case tracking-normal text-brass-dark">part of the story.</span>
          </p>
          <Link href="/im-new" className="btn-square bg-midnight px-7 py-4 text-[17px] font-semibold text-ivory">
            Plan your visit
          </Link>
        </div>
      </section>
    </main>
  );
}
