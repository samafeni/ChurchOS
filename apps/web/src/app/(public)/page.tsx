import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, CalendarDays, Church, Globe2 } from 'lucide-react';
import { churchProfile } from '@/lib/church-profile';
import { PastorsPortrait } from '@/components/layout/PastorsPortrait';
import { GlowCard } from '@/components/ui/GlowCard';
// Imported (not a path) so Next.js adds a tiny blurred preview that shows
// instantly while the full photo arrives.
import heroImage from '../../../public/images/preaching-all-people.jpg';

// Shared type tokens for this page.
const eyebrow = 'text-[14px] font-semibold tracking-[0.24em]';
const h2 = 'mt-3 font-display text-[36px] font-semibold uppercase leading-[1] tracking-[0.01em] text-midnight md:text-[48px]';
const accent = 'font-accent font-normal normal-case italic tracking-normal';
const textLink = 'inline-block border-b border-brass pb-0.5 font-semibold no-underline';
const section = 'mx-auto max-w-7xl px-5 md:px-8';

const STATS = [
  { icon: Church, n: '2023', label: 'Planted in Carlisle', sub: 'Our local branch' },
  { icon: CalendarDays, n: '2', label: 'Sunday services', sub: 'Solemn 10am · Celebration 11am' },
  { icon: Globe2, n: '190+', label: 'Countries worldwide', sub: 'The RCCG family' },
];

// Time pills in the style of the church's printed flyers.
const SCHEDULE = [
  { day: 'Sunday', time: '10:00 – 11:00am', tone: 'bg-midnight-deep', name: 'Solemn Service', body: 'A quiet, reverent gathering for worship and the Word. Coffee and fellowship follow.' },
  { day: 'Sunday', time: '11:00am – 1:00pm', tone: 'bg-brass text-midnight', name: 'Celebration Service', body: 'Vibrant praise, prayer and preaching for the whole family. Opens with Sunday School, 11:00 – 11:30.' },
  { day: 'Mon – Fri', time: '6:00 – 6:30am', tone: 'bg-forest', name: 'Tongues & Declaration Call', body: 'Start the day in prayer together.' },
  { day: 'Wednesday', time: '7:00 – 8:00pm', tone: 'bg-forest', name: 'Midweek Service', body: 'Online via Microsoft Teams. All are welcome to join.' },
  { day: '3rd Saturday', time: '2:00 – 4:00pm', tone: 'bg-forest', name: 'Clean Carlisle', body: 'Our monthly community clean-up. Meet at the centre; kit provided.' },
  { day: 'Last Saturday', time: '6:00 – 9:00pm', tone: 'bg-brass text-midnight', name: 'Revival Tent', body: 'Three hours of praying in the Holy Spirit. On site and live online.' },
];

const STEPS = [
  { n: '01', title: "I'm new here", body: 'Tell us a little about you and we will make your first Sunday easy.', cta: 'Plan your visit', href: '/im-new' },
  { n: '02', title: 'Ask for prayer', body: 'Whatever you are facing, we are here to stand with you in prayer.', cta: 'Send a request', href: '/prayer-request' },
  { n: '03', title: 'Share a testimony', body: "Your story of God's faithfulness could change someone's life.", cta: 'Tell your story', href: '/testimony' },
];

export default function HomePage() {
  return (
    <main className="bg-ivory text-[#1B2033]">
      {/* Hero — headline over the wall, congregation in worship below */}
      <section className="relative isolate flex flex-col bg-midnight-ink text-ivory md:h-[940px]">
        <div className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-8 pt-28 text-center md:max-w-6xl md:pb-0 md:pt-28">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-ivory/20 bg-ivory/[0.06] px-3.5 py-1.5 text-[14px] font-semibold tracking-[0.18em] text-ivory/90 backdrop-blur md:text-[14px]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-brass-light opacity-70 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brass-light" />
            </span>
            SUNDAYS 10AM &amp; 11AM · CARLISLE
          </p>
          <h1 className="mt-5 font-display text-[50px] font-bold uppercase leading-[0.95] tracking-[0.005em] md:whitespace-nowrap md:text-[80px]">
            A church for <span className={`${accent} text-brass-light`}>all</span> people
          </h1>
          <p className="mx-auto mt-4 max-w-[600px] text-[19px] leading-relaxed text-ivory/90 md:text-[21px]">
            A Spirit-filled family in the heart of Carlisle. Come as you are; you will be welcomed, prayed for, and never alone.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-7">
            <Link href="/im-new" className="btn-glow bg-brass px-8 py-4 text-[17px] text-midnight hover:bg-brass-light">
              Plan your visit
            </Link>
            <Link href="/watch" className="border-b border-ivory/50 pb-0.5 text-[17px] font-semibold text-ivory">
              Watch online
            </Link>
          </div>
        </div>

        <div className="relative -z-10 h-[340px] w-full md:absolute md:inset-x-0 md:bottom-0 md:top-[356px] md:h-auto">
          <Image
            src={heroImage}
            placeholder="blur"
            alt="A guest minister preaching to the congregation at a Sunday service at RCCG Carlisle Prayer Chapel"
            fill
            priority
            quality={80}
            sizes="100vw"
            className="object-cover object-[52%_30%] md:object-[center_12%]"
          />
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,#09132E_0%,rgba(9,19,46,0)_25%,rgba(9,19,46,0)_70%,#09132E_100%)] md:bg-[linear-gradient(180deg,#09132E_0%,rgba(9,19,46,.85)_14%,rgba(9,19,46,.35)_30%,rgba(9,19,46,0)_42%,rgba(9,19,46,0)_80%,rgba(9,19,46,.9)_100%)]" />
        </div>

        <div className="relative z-10 mx-auto mt-auto w-full max-w-7xl px-5 pb-6 md:px-8 md:pb-8">
          <div className="grid overflow-hidden rounded-xl border border-ivory/15 bg-midnight-ink/55 backdrop-blur-md md:grid-cols-[1fr_1.4fr_1fr]">
            {[
              ['SUNDAYS', 'Solemn 10am · Celebration 11am'],
              ['WHERE', 'Botcherby Community Centre, CA1 2UE'],
              ['MIDWEEK', 'Bible Study · Wed 7pm, online'],
            ].map(([k, v], i) => (
              <div key={k} className={`px-5 py-3.5 md:px-7 md:py-4 ${i > 0 ? 'border-t border-ivory/10 md:border-l md:border-t-0' : ''}`}>
                <p className="text-[14px] font-semibold tracking-[0.2em] text-brass-light">{k}</p>
                <p className="mt-0.5 text-[17px] font-medium text-ivory md:text-[18px]">{v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* At a glance */}
      <section className="border-t-2 border-brass bg-midnight text-ivory">
        <dl className={`${section} grid py-2 md:grid-cols-3`}>
          {STATS.map(({ icon: Icon, n, label, sub }, i) => (
            <div key={label} className={`flex items-center gap-5 py-6 md:justify-center md:py-8 ${i > 0 ? 'border-t border-ivory/10 md:border-l md:border-t-0' : ''}`}>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-brass/70 text-brass-light">
                <Icon className="h-6 w-6" strokeWidth={1.6} />
              </span>
              <div>
                <dd className="font-display text-[44px] font-bold leading-none text-brass-light md:text-[52px]">{n}</dd>
                <dt className="mt-1 font-display text-[17px] font-semibold uppercase tracking-[0.12em] text-ivory">{label}</dt>
                <dd className="text-[15px] text-ivory/60">{sub}</dd>
              </div>
            </div>
          ))}
        </dl>
      </section>

      {/* Welcome + worship photo */}
      <section className={`${section} grid items-center gap-10 py-14 md:grid-cols-2 md:gap-16 md:py-20`}>
        <div>
          <p className={`${eyebrow} text-forest`}>WELCOME HOME</p>
          <h2 className={h2}>
            A home for every heart, <span className={`${accent} text-brass-dark`}>a place to belong</span>
          </h2>
          <p className="mt-5 max-w-[520px] text-[19px] leading-relaxed text-[#3E4456]">
            We are a vibrant, multicultural Christian community in the heart of Carlisle, committed to worship, prayer, and making a lasting difference in our city. Whether you are taking your first steps of faith or have walked with God for decades, you are welcome here.
          </p>
          <p className="mt-4 max-w-[520px] text-[19px] leading-relaxed text-[#3E4456]">
            As part of the Redeemed Christian Church of God, one of the world&apos;s largest church families, we carry a simple, powerful conviction: <strong className="font-semibold text-midnight">every person matters to God.</strong>
          </p>
        </div>
        <figure className="relative aspect-[16/11] overflow-hidden rounded-2xl">
          <Image src="/images/hero-congregation.jpg" alt="Members of many nations listening and taking notes at a Sunday service" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover object-[center_30%]" />
        </figure>
      </section>

      {/* Pastors */}
      <section className={`${section} pb-14 md:pb-20`}>
        <div className="grid items-end overflow-hidden rounded-2xl border border-ivory-line bg-white md:grid-cols-[1fr_1fr]">
          <PastorsPortrait className="h-full" />
          <div className="self-center px-6 py-8 md:px-12 md:py-10">
            <p className={`${eyebrow} text-forest`}>OUR PASTORS</p>
            <h2 className={h2}>Pastor Samuel &amp; Pastor Christabel Afeni</h2>
            <p className="mt-4 font-accent text-[24px] italic leading-snug text-brass-dark">&ldquo;Come as you are. Leave transformed.&rdquo;</p>
            <div className="my-6 h-0.5 w-12 bg-brass" />
            <p className="max-w-md text-[19px] leading-relaxed text-[#3E4456]">Our lead pastors have been in full-time ministry since 2009, serving across Africa and Europe. They pioneered this church from the ground up, with obedience, prayer and a willingness to go where God called.</p>
            <Link href="/about" className={`${textLink} mt-6 text-midnight`}>
              Read our story
            </Link>
          </div>
        </div>
      </section>

      {/* Gather — schedule with time pills */}
      <section className="bg-midnight text-ivory">
        <div className={`${section} grid gap-10 py-14 md:grid-cols-[1fr_2fr] md:gap-14 md:py-16`}>
          <div>
            <p className={`${eyebrow} text-brass-light`}>GATHER WITH US</p>
            <h2 className="mt-3 font-display text-[36px] font-semibold uppercase leading-[1] tracking-[0.01em] md:text-[48px]">
              Every week, <span className={`${accent} text-brass-light`}>together</span>
            </h2>
            <p className="mt-5 max-w-[340px] text-[19px] leading-relaxed text-ivory/80">
              Two Sunday services, two styles of worship, one church family. Come to whichever suits you, or stay for both.
            </p>
            <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className={`${textLink} mt-6 text-ivory`}>
              Get directions
            </a>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {SCHEDULE.map((s) => (
              <li key={s.name} className="flex gap-4 rounded-xl border border-ivory/10 bg-ivory/[0.04] p-4">
                <span className={`flex w-[124px] shrink-0 flex-col justify-center rounded-lg px-3 py-2.5 font-display font-semibold uppercase leading-tight ${s.tone}`}>
                  <span className="text-[14px] tracking-[0.12em] opacity-80">{s.day}</span>
                  <span className="text-[19px]">{s.time}</span>
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-[21px] font-semibold uppercase leading-tight tracking-[0.01em]">{s.name}</span>
                  <span className="mt-1 block text-[16px] leading-snug text-ivory/70">{s.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Life at the chapel */}
      <section className={`${section} py-14 md:py-20`}>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={`${eyebrow} text-forest`}>LIFE AT THE CHAPEL</p>
            <h2 className={h2}>More than Sundays</h2>
          </div>
          <p className="max-w-[380px] text-[#3E4456]">Baptisms, outings and friendships that carry on long after the benediction.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
          <Photo src="/images/worship-hands.jpg" alt="The congregation worshipping with hands raised" caption="Sunday worship" className="h-64 md:col-span-2 md:row-span-2 md:h-full" position="center 35%" />
          <Photo src="/images/church-family-group.jpg" alt="The church family together after a Sunday service" caption="All nations, one family" className="h-64 md:h-[230px]" position="center 35%" />
          <Photo src="/images/baptism.jpg" alt="A newly baptised member with friends from the church" caption="Baptism day" className="h-64 md:h-[230px]" position="center 30%" />
          <Photo src="/images/outing-games.jpg" alt="Children and adults playing table football at the church summer outing" caption="Summer fun" className="h-64 md:h-[230px]" position="center 45%" />
          <Photo src="/images/minister-speaking.jpg" alt="A minister speaking to the congregation at a Sunday service" caption="Ministering the Word" className="h-64 md:h-[230px]" position="center 25%" />
          <Photo src="/images/listening-mixed.jpg" alt="A guest minister preaching to the congregation at a Sunday service at RCCG Carlisle Prayer Chapel" caption="Hearing the Word" className="h-64 md:h-[230px]" position="center 35%" />
        </div>
      </section>

      {/* Clean Carlisle */}
      <section className={`${section} pb-14 md:pb-20`}>
        <Link href="/clean-carlisle" className="group relative isolate grid overflow-hidden rounded-2xl bg-forest text-ivory md:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col justify-center p-7 md:p-12">
            <p className={`${eyebrow} text-brass-light`}>SERVING OUR CITY</p>
            <p className="mt-3 font-display text-[34px] font-semibold uppercase leading-[1] tracking-[0.01em] md:text-[44px]">
              Clean Carlisle. <span className={`${accent} text-brass-light`}>Love your streets.</span>
            </p>
            <p className="mt-4 max-w-md text-ivory/80">Join our community clean-ups. Neighbours, families and friends all welcome.</p>
            <span className="btn-glow mt-6 self-start bg-brass px-6 py-3.5 text-[17px] text-midnight">
              Volunteer with us <ArrowRight className="h-4 w-4" />
            </span>
          </div>
          <div className="relative h-60 md:h-auto md:min-h-[320px]">
            <Image src="/images/clean-group.jpg" alt="Clean Carlisle volunteers of all ages gathered before a community clean-up" fill sizes="(min-width: 768px) 640px, 100vw" className="object-cover object-[center_60%] transition duration-700 group-hover:scale-[1.03]" />
          </div>
        </Link>
      </section>

      {/* Next steps */}
      <section className={`${section} pb-14 md:pb-20`}>
        <p className={`${eyebrow} text-forest`}>YOUR NEXT STEP</p>
        <div className="mt-6 grid gap-5 md:grid-cols-3 md:gap-6">
          {STEPS.map((s, i) => (
            <GlowCard key={s.n} href={s.href} tone={(['gold', 'green', 'navy'] as const)[i]} bodyClassName="p-6 md:p-7">
              <span className="font-display text-[15px] font-semibold text-brass-dark">{s.n}</span>
              <span className="mt-2 font-display text-[26px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight">{s.title}</span>
              <span className="mt-2 flex-1 text-[#3E4456]">{s.body}</span>
              <span className="mt-5 flex items-center justify-between border-t border-ivory-line pt-4 font-semibold text-forest">
                {s.cta}
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ivory transition group-hover:bg-forest group-hover:text-ivory">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </span>
            </GlowCard>
          ))}
        </div>
      </section>

      {/* Giving */}
      <section className={`${section} pb-14 md:pb-20`}>
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-ivory-line bg-white p-6 md:p-10">
          <div className="max-w-xl">
            <p className={`${eyebrow} text-forest`}>GENEROSITY</p>
            <h2 className={h2}>
              Together, we build <span className={`${accent} text-brass-dark`}>for tomorrow</span>
            </h2>
            <p className="mt-3 text-[#3E4456]">Every gift brings us closer to a permanent home. Give through your own Stewardship account. UK taxpayers add 25% with Gift Aid, at no cost.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a href={churchProfile.stewardshipGivingUrl} target="_blank" rel="noopener noreferrer" className="btn-glow bg-brass px-6 py-3.5 text-[17px] text-midnight">
              Tithes &amp; offerings <ArrowUpRight className="h-4 w-4" />
            </a>
            <a href={churchProfile.buildingFundUrl} target="_blank" rel="noopener noreferrer" className="btn-square border border-midnight/20 px-6 py-3.5 text-[17px] text-midnight hover:border-midnight/50">
              Building Fund <ArrowUpRight className="h-4 w-4" />
            </a>
            <Link href="/give" className="ml-1 border-b border-brass pb-0.5 text-[17px] font-semibold text-midnight">
              How to give
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}

function Photo({ src, alt, caption, className, position }: { src: string; alt: string; caption: string; className: string; position: string }) {
  return (
    <figure className={`relative overflow-hidden rounded-2xl ${className}`}>
      <Image src={src} alt={alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" style={{ objectPosition: position }} />
      <figcaption className="absolute bottom-3 left-3 rounded-full bg-ivory/90 px-3 py-1 text-[15px] font-semibold text-midnight">{caption}</figcaption>
    </figure>
  );
}
