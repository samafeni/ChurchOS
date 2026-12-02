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
            God chose Carlisle. <Accent>And a team answered the call.</Accent>
          </>
        }
        lede="Different languages, different stories, one family, gathered in the heart of Cumbria since June 2023."
        image={{ src: '/images/worship.jpg', alt: 'Members worshipping together at Botcherby Community Centre', position: '60% center' }}
      />

      {/* Story — from the church's own About page */}
      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[1fr_1.3fr] lg:gap-16">
        <SectionTitle eyebrow="HOW IT BEGAN" title={<>Planted in <span className="font-accent font-normal normal-case italic tracking-normal text-brass-dark">June 2023</span></>} />
        <div className="flex flex-col gap-5 text-[17px] leading-relaxed text-[#3E4456]">
          <p>
            In June 2023, a team led by Pastor and Pastor Mrs Akinde of RCCG Kingdom Life Assembly, Doncaster came to Carlisle to plant a new church. RCCG Carlisle Prayer Chapel held its first service at Greystone Community Centre, and something began.
          </p>
          <p>
            Today, we gather every Sunday at Botcherby Community Centre, Victoria Road, CA1 2UE. People come from across Carlisle and beyond. Different languages, different stories, one family.
          </p>
          <p className="font-display text-[24px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight md:text-[28px]">
            We exist to worship God, make disciples, and serve this city. We are still young. We are still growing. <span className="font-accent font-normal normal-case italic tracking-normal text-brass-dark">And we are just getting started.</span>
          </p>
        </div>
      </section>

      {/* Lead pastors */}
      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        <div className="grid items-center gap-8 overflow-hidden rounded-2xl border border-ivory-line bg-white lg:grid-cols-[1fr_1.1fr]">
          <div className="relative aspect-[5/4] lg:aspect-auto lg:h-full lg:min-h-[420px]">
            <Image src="/images/pastors-couple-white.jpg" alt="Pastor Samuel Afeni and Pastor Christabel Afeni" fill sizes="(min-width: 1024px) 600px, 100vw" className="object-contain object-bottom" />
          </div>
          <div className="px-6 pb-8 lg:py-12 lg:pr-12">
            <SectionTitle eyebrow="YOUR LEAD PASTORS" title={<>Pastor Samuel &amp; Pastor Christabel Afeni</>} />
            <div className="my-6 h-0.5 w-12 bg-brass" />
            <div className="flex flex-col gap-4 text-[17px] leading-relaxed text-[#3E4456]">
              <p>
                Pastor Samuel and Pastor Mrs Christabel Afeni have been in full-time ministry since 2009. They have served across Africa and Europe: in city churches, in rural missions, in rooms with thousands, in rooms with hundreds, and in rooms with a handful.
              </p>
              <p>They pioneered this church from the ground up, with obedience, prayer, and a willingness to go where God called.</p>
              <p>They are also parents to three children who carry the vision in their very names: Sampraise, Sampeace and Samprecious.</p>
            </div>
            <p className="mt-6 font-accent text-[22px] italic text-brass-dark">&ldquo;Come as you are. Leave transformed.&rdquo;</p>
          </div>
        </div>
      </section>

      <section className="bg-midnight text-ivory">
        <div className="mx-auto grid max-w-7xl items-end gap-10 px-5 py-14 md:grid-cols-2 md:gap-16 md:px-8 md:py-16">
          <div>
            <p className="text-xs font-semibold tracking-[0.24em] text-brass-light">PART OF SOMETHING BIGGER</p>
            <p className="mt-4 font-display text-[32px] font-semibold uppercase leading-[1.05] tracking-[0.01em] md:text-[42px]">
              One family in <span className="font-accent font-normal normal-case italic tracking-normal text-brass-light">over 190 nations</span>
            </p>
          </div>
          <div>
            <p className="text-[17px] leading-relaxed text-ivory/80">
              RCCG Carlisle Prayer Chapel is part of the Redeemed Christian Church of God, a global movement under the leadership of the General Overseer, Pastor E.A. Adeboye. This is what drives everything we do.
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


      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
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
            Come and be <span className="font-accent italic font-normal normal-case tracking-normal text-brass-dark">part of the story.</span>
          </p>
          <Link href="/im-new" className="btn-square bg-midnight px-7 py-4 text-[15px] font-semibold text-ivory">
            Plan your visit
          </Link>
        </div>
      </section>
    </main>
  );
}
