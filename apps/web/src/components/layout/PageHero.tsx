import Image from 'next/image';
import type { ReactNode } from 'react';

interface PageHeroProps {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  image?: { src: string; alt: string; position?: string };
  children?: ReactNode;
}

// Shared opening band for every public page: deep navy, brass eyebrow and a
// light Fraunces headline, optionally over a church photo. It sits directly
// under the solid header so inner pages read as one family with the homepage.
export function PageHero({ eyebrow, title, lede, image, children }: PageHeroProps) {
  return (
    <section className="relative isolate overflow-hidden bg-midnight text-ivory">
      {image && (
        <>
          <Image src={image.src} alt={image.alt} fill priority quality={75} sizes="100vw" className="-z-20 object-cover" style={{ objectPosition: image.position ?? 'center' }} />
          <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(var(--shade)/.94)_0%,rgb(var(--shade)/.8)_45%,rgb(var(--shade)/.35)_100%)]" />
        </>
      )}
      <div className="mx-auto max-w-7xl px-5 pb-14 pt-12 md:px-8 md:pb-14 md:pt-20">
        <p className="text-[14px] font-semibold tracking-[0.28em] text-brass-light md:text-[14px]">{eyebrow}</p>
        <h1 className="mt-4 max-w-3xl font-display text-[40px] font-semibold leading-[1.04] md:text-[64px] uppercase tracking-[0.01em]">{title}</h1>
        {lede && <p className="mt-5 max-w-xl text-[18px] leading-relaxed text-ivory/80 md:text-[21px]">{lede}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}

export function Accent({ children }: { children: ReactNode }) {
  return <span className="font-accent italic font-normal normal-case tracking-normal text-brass-light">{children}</span>;
}

// Two-column layout for form pages: the form in a white card, a short
// reassurance panel beside it.
export function FormLayout({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 md:py-14 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-16">
      <aside className="order-2 lg:order-1">{aside}</aside>
      <div className="order-1 lg:order-2 [&>div]:rounded-2xl [&>div]:shadow-[0_30px_60px_-40px_rgb(var(--midnight-rgb)/.35)] [&_form]:gap-5 md:[&>div>div]:p-10">{children}</div>
    </div>
  );
}

export function SectionTitle({ eyebrow, title, className = '' }: { eyebrow: string; title: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="text-[14px] font-semibold tracking-[0.28em] text-forest">{eyebrow}</p>
      <h2 className="mt-3 font-display text-[32px] font-semibold leading-[1.08] text-midnight md:text-[44px] uppercase tracking-[0.01em]">{title}</h2>
    </div>
  );
}
