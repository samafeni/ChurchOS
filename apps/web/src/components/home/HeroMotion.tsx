import Image from 'next/image';
import Link from 'next/link';
import pastors from '../../../public/images/pastors-couple-close.png';
import ministerWoman from '../../../public/images/hero-minister-woman.png';
import ministerMan from '../../../public/images/hero-minister-man.png';

const fade = '[-webkit-mask-image:linear-gradient(180deg,#000_70%,transparent_100%)] [mask-image:linear-gradient(180deg,#000_70%,transparent_100%)]';

// Photos that fade in turn behind the big lettering.
const BACKDROPS = [
  '/images/worship-unsplash.jpg', // Unsplash (free licence); banners blurred
  '/images/worship-hands.jpg',
  '/images/congregation-joy.jpg',
  '/images/preacher-blue.jpg',
  '/images/worship-joy.jpg',
];

/**
 * Home hero in the style of a motion flyer: huge "SUNDAY SERVICE" lettering
 * slides in, the pastors rise in front of it, ministers stand either side
 * and worship photos cross-fade underneath. Pure CSS (see globals.css,
 * `hm-*`), so it costs nothing to load and holds still for anyone who has
 * reduced motion switched on.
 */
export function HeroMotion() {
  return (
    <section className="relative isolate overflow-hidden bg-midnight-ink text-ivory">
      {/* Rotating photo backdrop */}
      <div aria-hidden className="absolute inset-0 -z-20">
        {BACKDROPS.map((src, i) => (
          <div key={src} className="hm-backdrop absolute inset-0" style={{ animationDelay: `${i * 6}s` }}>
            <Image src={src} alt="" fill sizes="100vw" quality={60} priority={i === 0} className="object-cover object-center" />
          </div>
        ))}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(9,19,46,.55)_0%,rgba(9,19,46,.88)_60%,#09132E_100%)]" />
      </div>

      <div className="relative mx-auto flex min-h-[860px] max-w-7xl flex-col items-center px-5 pt-24 md:min-h-[940px] md:px-8 md:pt-24">
        <p className="hm-rise inline-flex items-center gap-2.5 rounded-full border border-ivory/20 bg-ivory/[0.06] px-3.5 py-1.5 text-[13px] font-semibold tracking-[0.18em] text-ivory/90 backdrop-blur md:text-[14px]">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-brass-light opacity-70 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-brass-light" />
          </span>
          RCCG CARLISLE PRAYER CHAPEL
        </p>

        {/* Big lettering */}
        <h1 className="mt-4 w-full text-center font-display font-bold uppercase leading-[0.82] tracking-[-0.01em]">
          <span className="hm-slide-l block text-[23vw] text-ivory md:text-[200px]">Sunday</span>
          <span className="hm-slide-r block text-[23vw] text-brass-light md:text-[200px]">Service</span>
          <span className="sr-only"> at RCCG Carlisle Prayer Chapel, a church for all people</span>
        </h1>

        {/* Pastors with ministers either side */}
        <div className="relative -mt-[16vw] w-full md:-mt-[110px]">
          {/* Ministers either side, rising just after the pastors */}
          <div aria-hidden className="hm-side-l absolute bottom-0 z-[1] hidden lg:left-[-5%] lg:block lg:w-[33%] lg:max-w-[480px]">
            <Image src={ministerWoman} alt="" sizes="480px" className={`h-auto w-full drop-shadow-[0_20px_30px_rgba(0,0,0,.5)] ${fade}`} />
          </div>
          <div aria-hidden className="hm-side-r absolute bottom-0 z-[1] hidden lg:right-[-5%] lg:block lg:w-[30%] lg:max-w-[440px]">
            <Image src={ministerMan} alt="" sizes="440px" className={`h-auto w-full drop-shadow-[0_20px_30px_rgba(0,0,0,.5)] ${fade}`} />
          </div>
          <div className="hm-pastors relative z-10 mx-auto w-[88%] max-w-[560px] md:w-[70%]">
            <Image
              src={pastors}
              alt="Pastor Samuel and Pastor Mrs Afeni, pastors of RCCG Carlisle Prayer Chapel"
              sizes="(min-width: 768px) 560px, 88vw"
              priority
              className={`h-auto w-full drop-shadow-[0_30px_40px_rgba(0,0,0,.55)] ${fade}`}
            />
          </div>
        </div>

        {/* Times + actions */}
        <div className="hm-rise-late relative z-10 -mt-6 pb-36 text-center md:-mt-10 md:pb-40">
          <p className="font-display text-[44px] font-bold leading-none tracking-[0.01em] text-brass-light md:text-[64px]">10AM &amp; 11AM</p>
          <p className="mt-2 text-[13px] font-semibold tracking-[0.28em] text-ivory/85 md:text-[15px]">BOTCHERBY COMMUNITY CENTRE · CARLISLE CA1 2UE</p>
          <p className="mx-auto mt-4 max-w-[520px] text-[17px] leading-relaxed text-ivory/85 md:text-[19px]">
            A church for <span className="font-accent italic text-brass-light">all</span> people. Come as you are; you will be welcomed, prayed for, and never alone.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-7">
            <Link href="/im-new" className="btn-glow bg-brass px-8 py-4 text-[17px] text-midnight hover:bg-brass-light">
              Plan your visit
            </Link>
            <Link href="/watch" className="border-b border-ivory/50 pb-0.5 text-[17px] font-semibold text-ivory">
              Watch online
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
