import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { churchProfile } from '@/lib/church-profile';

const eyebrow = 'text-xs font-semibold tracking-[0.28em]';
const h2 = 'mt-4 font-display text-[38px] font-light leading-[1.05] tracking-[-0.015em] text-midnight md:text-[54px]';
const textLink = 'inline-block border-b border-brass pb-0.5 font-medium no-underline';

const SERVICES = [
  {
    name: 'Solemn Service',
    time: '10:00 – 11:00am',
    body: 'A quiet, reverent hour of worship, hymns and the Word, for anyone who loves calm, reflective worship. Coffee and fellowship follow.',
  },
  {
    name: 'Celebration Service',
    time: '11:00am – 1:00pm',
    body: 'Joyful, vibrant praise, prayer and preaching for the whole family. Opens with Sunday School from 11:00 to 11:30.',
  },
];

const WEEK = [
  { label: 'Tongues & Declaration Call', time: '6:00', note: 'Monday – Friday' },
  { label: 'Bible Study', time: '19:00', note: 'Wednesday, Microsoft Teams' },
];

const STATS = [
  ['2023', 'Planted in Carlisle'],
  ['2', 'Sunday services'],
  ['190+', 'Nations in the RCCG family'],
  ['1', 'Church family'],
];

const STEPS = [
  { n: '01', title: "I'm new here", body: 'Tell us a little about you and we will make your first Sunday easy.', cta: 'Plan your visit', href: '/im-new' },
  { n: '02', title: 'Ask for prayer', body: 'Whatever you are facing, we are here to stand with you in prayer.', cta: 'Send a request', href: '/prayer-request' },
  { n: '03', title: 'Share a testimony', body: "Your story of God's faithfulness could change someone's life.", cta: 'Tell your story', href: '/testimony' },
];

export default function HomePage() {
  return (
    <main className="bg-ivory text-[#1B2033]">
      {/* Hero — full-bleed church family photo; header floats over it */}
      <section className="relative flex flex-col bg-midnight-ink text-ivory md:min-h-[860px]">
        <div className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-5 pb-8 pt-36 md:px-8 md:pb-16 md:pt-56">
          <div className="max-w-[620px]">
            <p className="inline-flex items-center gap-2.5 rounded-full border border-ivory/20 bg-ivory/[0.06] px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.18em] text-ivory/90 backdrop-blur md:text-xs">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-brass-light opacity-70 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brass-light" />
              </span>
              SUNDAYS 10AM &amp; 11AM · CARLISLE
            </p>
            <h1 className="mt-4 font-display text-[46px] font-light leading-[1.02] tracking-[-0.025em] md:mt-6 md:text-[92px] md:leading-[0.98]">
              A church for <span className="italic text-brass-light">all</span> people.
            </h1>
            <p className="mt-5 max-w-[500px] text-base leading-relaxed text-ivory/85 md:mt-7 md:text-lg">
              A Spirit-filled family in the heart of Carlisle. Come as you are; you will be welcomed, prayed for, and never alone.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-7 md:mt-10">
              <Link href="/im-new" className="btn-glow bg-brass px-7 py-4 text-[15px] font-semibold text-midnight hover:bg-brass-light">
                Plan your visit
              </Link>
              <Link href="/watch" className="border-b border-ivory/50 pb-0.5 text-[15px] font-medium text-ivory">
                Watch online
              </Link>
            </div>
          </div>
        </div>

        <div className="relative h-[400px] w-full md:absolute md:inset-0 md:h-auto">
          <Image
            src="/images/hero-lake.jpg"
            alt="The RCCG Carlisle church family together on the grass at a summer picnic in the Lake District"
            fill
            priority
            sizes="100vw"
            className="object-cover object-[58%_center] md:object-[center_62%]"
          />
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,#09132E_0%,rgba(9,19,46,0)_22%,rgba(9,19,46,0)_72%,#09132E_100%)] md:hidden" />
          <div aria-hidden className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(9,19,46,.92)_0%,rgba(9,19,46,.72)_34%,rgba(9,19,46,.12)_62%,rgba(9,19,46,0)_100%)] md:block" />
          <div aria-hidden className="absolute inset-0 hidden bg-[linear-gradient(180deg,rgba(9,19,46,.65)_0%,rgba(9,19,46,0)_22%,rgba(9,19,46,0)_70%,rgba(9,19,46,.75)_100%)] md:block" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 pb-6 md:px-8 md:pb-8">
          <div className="grid overflow-hidden rounded-2xl border border-ivory/15 bg-midnight-ink/40 backdrop-blur-md md:grid-cols-[1fr_1.4fr_1fr]">
            {[
              ['SUNDAYS', 'Solemn 10am · Celebration 11am'],
              ['WHERE', 'Botcherby Community Centre, CA1 2UE'],
              ['MIDWEEK', 'Bible Study · Wed 7pm, online'],
            ].map(([k, v], i) => (
              <div key={k} className={`px-5 py-4 md:px-7 md:py-5 ${i > 0 ? 'border-t border-ivory/10 md:border-l md:border-t-0' : ''}`}>
                <p className="text-[10.5px] font-semibold tracking-[0.22em] text-brass-light">{k}</p>
                <p className="mt-1 text-[15px] text-ivory md:text-base">{v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* At a glance */}
      <section className="mx-auto max-w-7xl px-5 pt-14 md:px-8 md:pt-20">
        <dl className="grid grid-cols-2 overflow-hidden rounded-2xl border border-ivory-line bg-white md:grid-cols-4">
          {STATS.map(([n, label], i) => (
            <div
              key={label}
              className={`px-6 py-7 md:px-8 md:py-9 ${i % 2 ? 'border-l border-ivory-line' : ''} ${i > 1 ? 'border-t border-ivory-line md:border-t-0' : ''} ${i === 2 ? 'md:border-l' : ''}`}
            >
              <dt className="sr-only">{label}</dt>
              <dd className="font-display text-[40px] font-light leading-none text-midnight md:text-[52px]">{n}</dd>
              <dd className="mt-3 text-[13px] font-medium tracking-[0.04em] text-[#5A5F6E]">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Welcome + worship photo */}
      <section className="mx-auto flex max-w-7xl flex-wrap items-center gap-12 px-5 pb-20 pt-16 md:gap-[72px] md:px-8 md:pb-32 md:pt-24">
        <div className="min-w-0 flex-[1_1_440px]">
          <p className={`${eyebrow} text-forest`}>WELCOME HOME</p>
          <p className="mt-6 font-display text-[27px] font-light leading-[1.32] tracking-[-0.01em] text-midnight md:text-[40px] md:leading-[1.25]">
            We are a family of every age, every nation and every story, gathered around Jesus, devoted to prayer, and{' '}
            <span className="italic text-brass-dark">rooted in Carlisle</span>.
          </p>
          <p className="mt-7 max-w-[460px] text-[#5A5F6E]">
            Wherever you were born and whatever brought you here, there is a seat for you on Sunday.
          </p>
        </div>
        <figure className="relative isolate min-w-0 flex-[1_1_520px]">
          <div className="relative aspect-[16/11] overflow-hidden rounded">
            <Image src="/images/worship.jpg" alt="Members worshipping together at Botcherby Community Centre" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover object-[60%_center]" />
          </div>
          <div aria-hidden className="absolute -bottom-3.5 -left-2.5 right-3.5 top-3.5 -z-10 rounded border border-brass md:-bottom-6 md:-left-6 md:right-6 md:top-6" />
        </figure>
      </section>

      {/* Pastors */}
      <section className="mx-auto flex max-w-7xl flex-wrap items-center gap-12 px-5 pb-20 md:gap-[72px] md:px-8 md:pb-32">
        <figure className="min-w-0 flex-[1_1_480px] overflow-hidden rounded-3xl bg-white shadow-[0_40px_80px_-50px_rgba(14,30,69,.45)] ring-1 ring-ivory-line">
          <div className="relative aspect-[5/4]">
            <Image src="/images/pastors-couple-white.jpg" alt="Pastor Samuel Afeni and Pastor Christabel Afeni" fill sizes="(min-width: 768px) 600px, 100vw" className="object-cover object-bottom" />
          </div>
        </figure>
        <div className="min-w-0 flex-[1_1_460px]">
          <p className={`${eyebrow} text-forest`}>OUR PASTORS</p>
          <h2 className={h2}>
            Pastor Samuel &amp;
            <br />
            Pastor Christabel Afeni
          </h2>
          <div className="my-8 h-px w-14 bg-brass" />
          <p className="max-w-md text-[17px] leading-relaxed text-[#5A5F6E]">Founding pastors of RCCG Carlisle Prayer Chapel since June 2023, serving together in ministry for two decades.</p>
          <Link href="/about" className={`${textLink} mt-7 text-midnight`}>
            Read our story
          </Link>
        </div>
      </section>

      {/* Gather */}
      <section className="bg-midnight text-ivory">
        <div className="mx-auto flex max-w-7xl flex-wrap gap-11 px-5 py-20 md:gap-[72px] md:px-8 md:py-[120px]">
          <div className="min-w-0 flex-[1_1_320px]">
            <p className={`${eyebrow} text-brass-light`}>GATHER WITH US</p>
            <h2 className="mt-4 font-display text-[38px] font-light leading-[1.05] tracking-[-0.015em] md:text-[54px]">
              Every week,
              <br />
              <span className="italic text-brass-light">together.</span>
            </h2>
            <p className="mt-6 max-w-[340px] text-ivory/70">
              Two Sunday services, two styles of worship, one church family. Come to whichever suits you, or stay for both.
            </p>
            <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className={`${textLink} mt-8 text-ivory`}>
              Get directions
            </a>
          </div>
          <div className="flex min-w-0 flex-[2_1_560px] flex-wrap gap-14">
            <div className="min-w-0 flex-[1_1_300px]">
              <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-ivory/55">SUNDAY</p>
              {SERVICES.map((r) => (
                <div key={r.name} className="border-b border-ivory/15 py-6">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="font-display text-[26px] text-brass-light">{r.name}</span>
                    <span className="shrink-0 tabular-nums text-ivory/80">{r.time}</span>
                  </div>
                  <p className="mt-2 max-w-md text-[15px] leading-relaxed text-ivory/65">{r.body}</p>
                </div>
              ))}
            </div>
            <div className="min-w-0 flex-[1_1_260px]">
              <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-ivory/55">IN THE WEEK</p>
              {WEEK.map((r) => (
                <div key={r.label} className="border-b border-ivory/15 py-[18px]">
                  <div className="flex justify-between gap-4">
                    <span>{r.label}</span>
                    <span className="tabular-nums text-ivory/65">{r.time}</span>
                  </div>
                  <span className="text-sm text-ivory/55">{r.note}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Life at the chapel */}
      <section className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-32">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className={`${eyebrow} text-forest`}>LIFE AT THE CHAPEL</p>
            <h2 className={h2}>More than Sundays.</h2>
          </div>
          <p className="max-w-[380px] text-[#5A5F6E]">Baptisms, outings and friendships that carry on long after the benediction.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-5">
          <Photo src="/images/baptism.jpg" alt="A newly baptised member with friends from the church" caption="Baptism day" className="h-60 md:col-span-2 md:h-[520px]" position="center 30%" />
          <Photo src="/images/sunday-service.jpg" alt="Members listening during a Sunday service" caption="Sunday service" className="h-[300px] md:h-[420px]" position="center 35%" />
          <Photo src="/images/outing.jpg" alt="Smiling church members together on a summer outing by a lake" caption="Summer outing, the Lake District" className="h-[300px] md:h-[420px]" position="center" />
        </div>
      </section>

      {/* Clean Carlisle */}
      <section className="mx-auto max-w-7xl px-5 pb-20 md:px-8 md:pb-28">
        <Link href="/clean-carlisle" className="group relative isolate flex min-h-[460px] flex-col justify-end overflow-hidden rounded-[32px] p-7 text-ivory md:min-h-[560px] md:p-14">
          <Image src="/images/clean-group.jpg" alt="Clean Carlisle volunteers of all ages gathered before a community clean-up" fill sizes="(min-width: 1280px) 1216px, 100vw" className="-z-20 object-cover object-[center_30%] transition duration-700 group-hover:scale-[1.02]" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(9,19,46,.96)_0%,rgba(9,19,46,.82)_38%,rgba(9,19,46,.25)_68%,rgba(9,19,46,0)_85%)]" />
          <p className="text-xs font-semibold tracking-[0.28em] text-brass-light">SERVING OUR CITY</p>
          <p className="mt-3 max-w-2xl font-display text-[34px] font-light leading-[1.08] md:text-[52px]">
            Clean Carlisle. <span className="italic text-brass-light">Love your streets.</span>
          </p>
          <p className="mt-4 max-w-xl text-ivory/80">Join our community clean-ups. Neighbours, families and friends all welcome.</p>
          <span className="mt-7 inline-flex items-center gap-2 self-start btn-glow bg-brass px-6 py-3.5 text-[15px] font-semibold text-midnight">
            Volunteer with us <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      </section>

      {/* Next steps */}
      <section className="mx-auto max-w-7xl px-5 pb-20 md:px-8 md:pb-32">
        <p className={`${eyebrow} text-forest`}>YOUR NEXT STEP</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3 md:gap-5">
          {STEPS.map((s) => (
            <Link
              key={s.n}
              href={s.href}
              className="group flex flex-col rounded-3xl border border-ivory-line bg-white p-7 transition hover:-translate-y-1 hover:shadow-[0_30px_60px_-40px_rgba(14,30,69,.45)] md:p-9"
            >
              <span className="font-display text-sm text-brass-dark">{s.n}</span>
              <span className="mt-5 font-display text-[28px] font-light text-midnight">{s.title}</span>
              <span className="mt-3 flex-1 text-[#5A5F6E]">{s.body}</span>
              <span className="mt-8 flex items-center justify-between border-t border-ivory-line pt-5 font-medium text-forest">
                {s.cta}
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ivory transition group-hover:bg-forest group-hover:text-ivory">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Giving */}
      <section className="mx-auto max-w-7xl px-5 pb-20 md:px-8 md:pb-32">
        <div className="relative isolate overflow-hidden rounded-[32px] bg-forest px-7 py-12 text-ivory md:px-16 md:py-20">
          <div aria-hidden className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full border border-brass/30" />
          <div aria-hidden className="absolute -right-8 -top-8 -z-10 h-80 w-80 rounded-full border border-brass/20" />
          <p className={`${eyebrow} text-brass-light`}>GENEROSITY</p>
          <h2 className="mt-4 max-w-2xl font-display text-[38px] font-light leading-[1.05] tracking-[-0.015em] md:text-[54px]">
            Together, we build <span className="italic text-brass-light">for tomorrow.</span>
          </h2>
          <p className="mt-6 max-w-xl text-ivory/75">
            Every gift brings us closer to a permanent home and greater impact for God&apos;s Kingdom. Giving is handled securely by Stewardship, and UK taxpayers can add 25% with Gift Aid.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <a href={churchProfile.stewardshipGivingUrl} target="_blank" rel="noopener noreferrer" className="btn-square bg-ivory px-7 py-4 text-[15px] font-semibold text-midnight hover:bg-white">
              Tithes &amp; offerings <ArrowUpRight className="h-4 w-4" />
            </a>
            <a href={churchProfile.buildingFundUrl} target="_blank" rel="noopener noreferrer" className="btn-square border border-ivory/40 px-7 py-4 text-[15px] font-semibold text-ivory hover:bg-ivory/10">
              Building Fund <ArrowUpRight className="h-4 w-4" />
            </a>
            <Link href="/gift-aid" className="ml-1 border-b border-ivory/40 pb-0.5 text-[15px] font-medium text-ivory">
              Gift Aid declaration
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function Photo({ src, alt, caption, className, position }: { src: string; alt: string; caption: string; className: string; position: string }) {
  return (
    <figure className={`relative overflow-hidden rounded ${className}`}>
      <Image src={src} alt={alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" style={{ objectPosition: position }} />
      <figcaption className="absolute bottom-4 left-4 rounded-full bg-ivory/90 px-3.5 py-1.5 text-[13px] font-medium text-midnight">{caption}</figcaption>
    </figure>
  );
}
