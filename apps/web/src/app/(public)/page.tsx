import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { churchProfile } from '@/lib/church-profile';
import { PastorsPortrait } from '@/components/layout/PastorsPortrait';
import { GlowCard } from '@/components/ui/GlowCard';
import { site } from '@/churches';

// Shared type tokens for this page.
const eyebrow = 'text-[14px] font-semibold tracking-[0.24em]';
const h2 = 'mt-3 font-display text-[36px] font-semibold uppercase leading-[1] tracking-[0.01em] text-midnight md:text-[48px]';
const accent = 'font-accent font-normal normal-case italic tracking-normal';
const textLink = 'inline-block border-b border-brass pb-0.5 font-semibold no-underline';
const section = 'mx-auto max-w-7xl px-5 md:px-8';

// The church's own wording, schedule and photos (src/churches).
const home = site.home;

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
        <div className="relative z-10 mx-auto w-full max-w-4xl px-5 pb-8 pt-36 text-center md:max-w-6xl md:pb-0 md:pt-36">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-ivory/20 bg-ivory/[0.06] px-3.5 py-1.5 text-[14px] font-semibold tracking-[0.18em] text-ivory/90 backdrop-blur md:text-[14px]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-brass-light opacity-70 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-brass-light" />
            </span>
            {home.badge}
          </p>
          <h1 className="mt-5 font-display text-[50px] font-bold uppercase leading-[0.95] tracking-[0.005em] md:whitespace-nowrap md:text-[80px]">
            {home.title}
          </h1>
          <p className="mx-auto mt-4 max-w-[600px] text-[19px] leading-relaxed text-ivory/90 md:text-[21px]">
            {home.lede}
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

        <div className="relative -z-10 h-[340px] w-full md:absolute md:inset-x-0 md:bottom-0 md:top-[150px] md:h-auto">
          <Image
            src={home.heroImage.src}
            placeholder="blur"
            alt={home.heroImage.alt}
            fill
            priority
            quality={80}
            sizes="100vw"
            className={`object-cover ${home.heroImage.className}`}
          />
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgb(var(--shade))_0%,rgb(var(--shade)/0)_25%,rgb(var(--shade)/0)_70%,rgb(var(--shade))_100%)] md:bg-[linear-gradient(180deg,rgb(var(--shade))_0%,rgb(var(--shade)/.85)_14%,rgb(var(--shade)/.35)_30%,rgb(var(--shade)/0)_42%,rgb(var(--shade)/0)_80%,rgb(var(--shade)/.9)_100%)]" />
        </div>

        <div className="relative z-10 mx-auto mt-auto w-full max-w-7xl px-5 pb-6 md:px-8 md:pb-8">
          <div className="grid overflow-hidden rounded-xl border border-ivory/15 bg-midnight-ink/55 backdrop-blur-md md:grid-cols-[1fr_1.4fr_1fr]">
            {home.glance.map(([k, v], i) => (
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
          {home.stats.map(({ icon: Icon, n, label, sub }, i) => (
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
            {home.welcomeTitle}
          </h2>
          {home.welcome}
        </div>
        <figure className="relative aspect-[16/11] overflow-hidden rounded-2xl">
          <Image src={home.welcomeImage.src} alt={home.welcomeImage.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className={`object-cover ${home.welcomeImage.className}`} />
        </figure>
      </section>

      {/* Pastors */}
      <section className={`${section} pb-14 md:pb-20`}>
        <div className="grid items-end overflow-hidden rounded-2xl border border-ivory-line bg-white md:grid-cols-[1fr_1fr]">
          <PastorsPortrait className="h-full" />
          <div className="self-center px-6 py-8 md:px-12 md:py-10">
            <p className={`${eyebrow} text-forest`}>OUR PASTORS</p>
            <h2 className={h2}>{home.pastorsTitle}</h2>
            {home.pastorsQuote ? <p className="mt-4 font-accent text-[24px] italic leading-snug text-brass-dark">&ldquo;{home.pastorsQuote}&rdquo;</p> : null}
            <div className="my-6 h-0.5 w-12 bg-brass" />
            <p className="max-w-md text-[19px] leading-relaxed text-[#3E4456]">{home.pastorsBlurb}</p>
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
              {home.gatherIntro}
            </p>
            <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className={`${textLink} mt-6 text-ivory`}>
              Get directions
            </a>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {home.schedule.map((s) => (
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
      {home.photos.length > 0 ? (
      <section className={`${section} py-14 md:py-20`}>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={`${eyebrow} text-forest`}>{home.lifeEyebrow}</p>
            <h2 className={h2}>More than Sundays</h2>
          </div>
          <p className="max-w-[380px] text-[#3E4456]">{home.lifeIntro}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
          {home.photos.map((p) => (
            <Photo key={p.src} {...p} />
          ))}
        </div>
      </section>
      ) : null}

      {/* The church's own outreach (Clean Carlisle for church 1) */}
      {home.outreachCard ? (
      <section className={`${section} pb-14 md:pb-20`}>
        <Link href={home.outreachCard.href} className="group relative isolate grid overflow-hidden rounded-2xl bg-forest text-ivory md:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col justify-center p-7 md:p-12">
            <p className={`${eyebrow} text-brass-light`}>{home.outreachCard.eyebrow}</p>
            <p className="mt-3 font-display text-[34px] font-semibold uppercase leading-[1] tracking-[0.01em] md:text-[44px]">
              {home.outreachCard.title}
            </p>
            <p className="mt-4 max-w-md text-ivory/80">{home.outreachCard.body}</p>
            <span className="btn-glow mt-6 self-start bg-brass px-6 py-3.5 text-[17px] text-midnight">
              {home.outreachCard.cta} <ArrowRight className="h-4 w-4" />
            </span>
          </div>
          <div className="relative h-60 md:h-auto md:min-h-[320px]">
            <Image src={home.outreachCard.image.src} alt={home.outreachCard.image.alt} fill sizes="(min-width: 768px) 640px, 100vw" className={`object-cover ${home.outreachCard.image.className} transition duration-700 group-hover:scale-[1.03]`} />
          </div>
        </Link>
      </section>
      ) : null}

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
            <p className="mt-3 text-[#3E4456]">{home.givingBody}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a href={churchProfile.stewardshipGivingUrl} target="_blank" rel="noopener noreferrer" className="btn-glow bg-brass px-6 py-3.5 text-[17px] text-midnight">
              Tithes &amp; offerings <ArrowUpRight className="h-4 w-4" />
            </a>
            {churchProfile.buildingFundUrl ? (
              <a href={churchProfile.buildingFundUrl} target="_blank" rel="noopener noreferrer" className="btn-square border border-midnight/20 px-6 py-3.5 text-[17px] text-midnight hover:border-midnight/50">
                Building Fund <ArrowUpRight className="h-4 w-4" />
              </a>
            ) : null}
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
