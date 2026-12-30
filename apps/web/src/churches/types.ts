import type { ReactNode } from 'react';
import type { StaticImageData } from 'next/image';
import type { LucideIcon } from 'lucide-react';

// A church's own website copy and photos. Facts shared with the API (name,
// address, pastors, codes, links) live in @churchos/church-config; this is
// the wording and pictures that only the website shows. Each church has one
// file in this folder, picked at build time by NEXT_PUBLIC_CHURCH_ID.

export interface Pic {
  src: string;
  alt: string;
  /** CSS object-position, e.g. "center 35%". */
  position?: string;
}

export interface Outreach {
  /** The route under /, e.g. "clean-carlisle". */
  slug: string;
  /** "Clean Carlisle" — also the prefix on volunteer sign-ups. */
  name: string;
  metadata: { title: string; description: string };
  Page: () => ReactNode;
}

export interface ChurchContent {
  meta: { description: string };
  /** Photo of the lead pastor(s), cut out on a transparent background. */
  pastorsPhoto: Pic;

  home: {
    badge: string;
    title: ReactNode;
    lede: string;
    heroImage: { src: StaticImageData; alt: string; className: string };
    glance: [string, string][];
    stats: { icon: LucideIcon; n: string; label: string; sub: string }[];
    welcomeTitle: ReactNode;
    welcome: ReactNode;
    welcomeImage: { src: string; alt: string; className: string };
    pastorsTitle: ReactNode;
    pastorsQuote: string;
    pastorsBlurb: string;
    gatherIntro: string;
    schedule: { day: string; time: string; tone: string; name: string; body: string }[];
    lifeEyebrow: string;
    lifeIntro: string;
    photos: { src: string; alt: string; caption: string; className: string; position: string }[];
    outreachCard: null | {
      href: string;
      eyebrow: string;
      title: ReactNode;
      body: string;
      cta: string;
      image: { src: string; alt: string; className: string };
    };
    givingBody: string;
  };

  about: {
    title: ReactNode;
    lede: string;
    image: Pic;
    storyTitle: ReactNode;
    story: ReactNode;
    pastorsTitle: ReactNode;
    pastorsBio: ReactNode;
    pastorsQuote: string;
    photos: [string, string, string][];
  };

  footer: {
    /** Under "Your seat is waiting": "Solemn Service 10am · … · Botcherby Community Centre" */
    sundayLine: string;
    blurb: string;
    /** Address lines under VISIT. */
    visitLines: string[];
  };
  /** Extra footer link for the church's outreach, if it has one. */
  exploreExtra: { href: string; label: string }[];

  /** The slow-running line under the header. */
  /** The church's own logo lockup, drawn for the dark header and footer.
   *  Without one, the header shows the RCCG seal and the name in two lines. */
  logo?: { src: string; alt: string; width: number; height: number };
  /** The same lockup for white paper and pages (posters, printouts). */
  logoOnLight?: { src: string; alt: string; width: number; height: number };
  ticker: { text: string; href?: string }[];

  /** "Your first Sunday" panel beside the I'm New and Plan-a-visit forms. */
  firstSunday: { items: [string, string][]; mapTitle: string; photo: { src: string; alt: string; className: string } };

  /** Hero photos of the smaller pages. */
  heroes: Record<'watch' | 'contact' | 'give' | 'imNew' | 'prayer' | 'training' | 'giftAid' | 'events' | 'testimony' | 'believe', Pic>;
  /** Contact page: address lines under "Visit us". */
  contactAddress: [string, string];
  /** Home and Give pages: who gifts serve. */
  givingReach: string;

  outreach: Outreach | null;
}
