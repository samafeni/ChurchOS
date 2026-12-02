import Image from 'next/image';
import Link from 'next/link';
import { CopyBankDetails } from '@/components/home/CopyBankDetails';
import { churchProfile } from '@/lib/church-profile';

const eyebrow = 'text-xs font-semibold tracking-[0.28em]';
const h2 = 'mt-4 font-display text-[38px] font-light leading-[1.05] tracking-[-0.015em] text-midnight md:text-[54px]';
const textLink = 'inline-block border-b border-brass pb-0.5 font-medium no-underline';

const SUNDAY = [
  { label: "Workers' Meeting", time: '10:30' },
  { label: 'Sunday School', time: '11:00' },
  { label: 'Main Service', time: '11:30 – 1:00', main: true },
  { label: 'Intercessory Prayers', time: '21:00' },
];

const WEEK = [
  { label: 'Tongues & Declaration Call', time: '6:00', note: 'Monday – Friday' },
  { label: 'Bible Study', time: '19:00', note: 'Wednesday, Microsoft Teams' },
];

const STEPS = [
  { n: '01', title: "I'm new here", body: 'Tell us a little about you and we will make your first Sunday easy.', cta: 'Plan your visit', href: '/im-new' },
  { n: '02', title: 'Ask for prayer', body: 'Whatever you are facing, we are here to stand with you in prayer.', cta: 'Send a request', href: '/prayer-request' },
  { n: '03', title: 'Share a testimony', body: "Your story of God's faithfulness could change someone's life.", cta: 'Tell your story', href: '/testimony' },
];

export default function HomePage() {
  const bank = churchProfile.bankDetails;

  return (
    <main className="bg-ivory text-[#1B2033]">
      {/* Hero — full-bleed church family photo; header floats over it */}
      <section className="relative flex flex-col bg-midnight-ink text-ivory md:min-h-[860px]">
        <div className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-5 pb-8 pt-28 md:px-8 md:pb-16 md:pt-48">
          <div className="max-w-[620px]">
            <p className={`${eyebrow} text-[11px] text-brass-light md:text-xs`}>EST. 2023 · CARLISLE, CUMBRIA</p>
            <h1 className="mt-4 font-display text-[46px] font-light leading-[1.02] tracking-[-0.025em] md:mt-6 md:text-[92px] md:leading-[0.98]">
              A church for <span className="italic text-brass-light">all</span> people.
            </h1>
            <p className="mt-5 max-w-[500px] text-base leading-relaxed text-ivory/85 md:mt-7 md:text-lg">
              A Spirit-filled family in the heart of Carlisle. Come as you are; you will be welcomed, prayed for, and never alone.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-7 md:mt-10">
              <Link href="/im-new" className="rounded-full bg-brass px-7 py-4 text-[15px] font-semibold text-midnight hover:bg-brass-light">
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
          <div className="flex flex-wrap gap-px overflow-hidden rounded-[18px] border border-ivory/20 bg-ivory/20 backdrop-blur-md">
            <div className="flex-[1_1_260px] bg-midnight-ink/55 px-5 py-4 md:px-6 md:py-5">
              <p className="text-[11px] font-semibold tracking-[0.2em] text-brass-light">THIS SUNDAY</p>
              <p className="mt-1 font-display text-[22px]">Main Service · 11:30am</p>
            </div>
            <div className="flex-[1_1_260px] bg-midnight-ink/55 px-5 py-4 md:px-6 md:py-5">
              <p className="text-[11px] font-semibold tracking-[0.2em] text-brass-light">WHERE</p>
              <p className="mt-1">Botcherby Community Centre, Victoria Road, CA1 2UE</p>
            </div>
            <div className="flex-[1_1_220px] bg-midnight-ink/55 px-5 py-4 md:px-6 md:py-5">
              <p className="text-[11px] font-semibold tracking-[0.2em] text-brass-light">MIDWEEK</p>
              <p className="mt-1">Bible Study · Wednesday 7pm, online</p>
            </div>
          </div>
        </div>
      </section>

      {/* Welcome + worship photo */}
      <section className="mx-auto flex max-w-7xl flex-wrap items-center gap-12 px-5 py-20 md:gap-[72px] md:px-8 md:py-32">
        <div className="min-w-0 flex-[1_1_440px]">
          <p className={`${eyebrow} text-forest`}>WELCOME HOME</p>
          <p className="mt-7 font-display text-[28px] font-light leading-[1.3] tracking-[-0.01em] text-midnight md:text-[44px] md:leading-[1.22]">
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
        <figure className="relative isolate min-w-0 max-w-[520px] flex-[1_1_420px]">
          <div className="relative aspect-[4/5] overflow-hidden rounded">
            <Image src="/images/pastors.jpg" alt="Pastor Samuel Afeni and Pastor Christabel Afeni" fill sizes="(min-width: 768px) 520px, 100vw" className="object-cover object-[center_30%]" />
          </div>
          <div aria-hidden className="absolute -bottom-3.5 -right-2.5 left-3.5 top-3.5 -z-10 rounded border border-brass md:-bottom-6 md:-right-6 md:left-6 md:top-6" />
        </figure>
        <div className="min-w-0 flex-[1_1_460px]">
          <p className={`${eyebrow} text-forest`}>OUR PASTORS</p>
          <h2 className={h2}>
            Pastor Samuel &amp;
            <br />
            Pastor Christabel Afeni
          </h2>
          <div className="my-8 h-px w-14 bg-brass" />
          <p className="text-[#5A5F6E]">Founding pastors of RCCG Carlisle Prayer Chapel since June 2023.</p>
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
              Children&apos;s church runs alongside the Main Service, so the whole family can worship together.
            </p>
            <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className={`${textLink} mt-8 text-ivory`}>
              Get directions
            </a>
          </div>
          <div className="flex min-w-0 flex-[2_1_560px] flex-wrap gap-14">
            <div className="min-w-0 flex-[1_1_300px]">
              <p className="mb-2 text-xs font-semibold tracking-[0.2em] text-ivory/55">SUNDAY</p>
              {SUNDAY.map((r) => (
                <div key={r.label} className="flex items-baseline justify-between gap-4 border-b border-ivory/15 py-[18px]">
                  <span className={r.main ? 'font-display text-[26px] text-brass-light' : ''}>{r.label}</span>
                  <span className={`tabular-nums ${r.main ? 'text-brass-light' : 'text-ivory/65'}`}>{r.time}</span>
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

      {/* Next steps */}
      <section className="border-y border-ivory-line">
        <div className="mx-auto grid max-w-7xl grid-cols-1 px-5 md:grid-cols-3 md:px-8">
          {STEPS.map((s, i) => (
            <Link
              key={s.n}
              href={s.href}
              className={`flex flex-col gap-3.5 py-9 md:py-14 ${i > 0 ? 'border-t border-ivory-line md:border-l md:border-t-0 md:pl-10' : ''} ${i < 2 ? 'md:pr-10' : ''}`}
            >
              <span className="font-display text-[15px] text-brass-dark">{s.n}</span>
              <span className="font-display text-[30px] text-midnight">{s.title}</span>
              <span className="text-[#5A5F6E]">{s.body}</span>
              <span className="mt-2 font-medium text-forest">{s.cta} →</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Giving */}
      <section className="mx-auto flex max-w-7xl flex-wrap items-center gap-12 px-5 py-20 md:gap-[72px] md:px-8 md:py-32">
        <div className="min-w-0 flex-[1_1_440px]">
          <p className={`${eyebrow} text-forest`}>GENEROSITY</p>
          <h2 className={h2}>
            Together, we build
            <br />
            <span className="italic text-brass-dark">for tomorrow.</span>
          </h2>
          <p className="mt-6 max-w-[460px] text-[#5A5F6E]">
            Every gift brings us closer to a permanent home and greater impact for God&apos;s Kingdom. UK taxpayers can add 25% at no cost with Gift Aid.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-7">
            <Link href="/give" className="rounded-full bg-midnight px-7 py-4 text-[15px] font-semibold text-ivory hover:bg-midnight-deep">
              Give online
            </Link>
            <Link href="/gift-aid" className={`${textLink} text-midnight`}>
              Make a Gift Aid declaration
            </Link>
          </div>
        </div>
        <div className="min-w-0 flex-[1_1_440px] rounded bg-forest px-6 py-7 text-ivory md:p-11">
          <p className="text-xs font-semibold tracking-[0.2em] text-brass-light">BANK TRANSFER</p>
          <p className="mb-8 mt-3.5 font-display text-[26px]">RCCG Carlisle Prayer Chapel</p>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-ivory/20 pt-6 md:grid-cols-3">
            <div>
              <dt className="text-[11px] tracking-[0.16em] text-ivory/60">SORT CODE</dt>
              <dd className="mt-1.5 text-xl tabular-nums tracking-wide md:text-[22px]">{bank.sortCode}</dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-[0.16em] text-ivory/60">ACCOUNT</dt>
              <dd className="mt-1.5 text-xl tabular-nums tracking-wide md:text-[22px]">{bank.accountNumber}</dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-[0.16em] text-ivory/60">BANK</dt>
              <dd className="mt-1.5 text-xl md:text-[22px]">Lloyds</dd>
            </div>
          </dl>
          <CopyBankDetails />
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
