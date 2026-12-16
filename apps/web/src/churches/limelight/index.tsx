import { CalendarDays, Church, Globe2 } from 'lucide-react';
import { Accent } from '@/components/layout/PageHero';
import type { ChurchContent } from '../types';
import placeholder from '../../../public/images/limelight/placeholder.jpg';

// Church 2: RCCG The Limelight Church, Manchester. Wording from the church's
// own websites (rccgtlcmanchester.org, rccgthelimelightchurch.org), read on
// 15/12/2026. The pastors' photo was supplied on 16/12/2026 (background
// removed); other photos are plain placeholders until the church sends its
// own with permission to use them, and empty lists hide their sections.
const accent = 'font-accent font-normal normal-case italic tracking-normal';
const PLACEHOLDER = '/images/limelight/placeholder.jpg';

export const limelight: ChurchContent = {
  meta: {
    description:
      'RCCG The Limelight Church Manchester: a parish of the Redeemed Christian Church of God at 12–14 Midland Street, M12 6LB. Sunday Worship 9:45am, Midweek Empowerment Service Thursday 6:30pm.',
  },
  pastorsPhoto: { src: '/images/limelight/pastors-cut.png', alt: 'Pastor Lydia Oyewo and Pastor Muyiwa Oyewo' },

  home: {
    badge: 'SUNDAYS 9:45AM · MANCHESTER',
    title: (
      <>
        A place of His presence,
        <br />
        <span className={`${accent} text-brass-light`}>a people of His purpose</span>
      </>
    ),
    lede: 'A church that feels like home, in the heart of Manchester. Come as you are and experience the love and grace of God.',
    heroImage: { src: placeholder, alt: 'RCCG The Limelight Church Manchester', className: 'object-center' },
    glance: [
      ['SUNDAYS', 'Sunday Worship 9:45am'],
      ['WHERE', '12–14 Midland Street, M12 6LB'],
      ['MIDWEEK', 'Empowerment Service · Thu 6:30pm'],
    ],
    stats: [
      { icon: Church, n: '9:45am', label: 'Sunday worship', sub: 'Prayers, worship and the Word' },
      { icon: CalendarDays, n: '6:30pm', label: 'Thursday midweek', sub: 'Empowerment Service' },
      { icon: Globe2, n: '190+', label: 'Countries worldwide', sub: 'The RCCG family' },
    ],
    welcomeTitle: (
      <>
        A church that <span className={`${accent} text-brass-dark`}>feels like home</span>
      </>
    ),
    welcome: (
      <>
        <p className="mt-5 max-w-[520px] text-[19px] leading-relaxed text-[#3E4456]">
          We are a parish of the Redeemed Christian Church of God, passionately committed to transforming lives through the gospel of Jesus Christ. Whether you are taking your first steps in faith or you have been on this journey for years, there is a place for you here.
        </p>
        <p className="mt-4 max-w-[520px] text-[19px] leading-relaxed text-[#3E4456]">
          We believe church should be a place where everyone is welcome, regardless of background or beliefs. <strong className="font-semibold text-midnight">Come as you are.</strong>
        </p>
      </>
    ),
    welcomeImage: { src: PLACEHOLDER, alt: 'RCCG The Limelight Church Manchester', className: 'object-center' },
    pastorsTitle: <>Pastor Muyiwa &amp; Pastor Lydia Oyewo</>,
    pastorsQuote: 'A Place of His Presence, A People of His Purpose.',
    pastorsBlurb: 'Pastor Muyiwa and Pastor Lydia Oyewo lead RCCG The Limelight Church Manchester.',
    gatherIntro: 'We gather together to worship, learn, and grow in fellowship. Everyone is welcome.',
    schedule: [
      { day: 'Sunday', time: '9:45am', tone: 'bg-brass text-midnight', name: 'Sunday Worship', body: 'Join us for prayers, worship and the Word.' },
      { day: 'Thursday', time: '6:30pm', tone: 'bg-midnight-deep', name: 'Midweek Empowerment', body: 'A time of deeper study and fellowship.' },
      { day: 'Every night', time: '10:00 – 11:00pm', tone: 'bg-forest', name: 'Night Prayers', body: 'Close the day in prayer together.' },
      { day: 'Live', time: 'Mixlr & YouTube', tone: 'bg-forest', name: 'Listen or watch live', body: "Can't make it in person? Stream our services live." },
    ],
    lifeEyebrow: 'LIFE AT THE LIMELIGHT',
    lifeIntro: 'A diverse, multi-generational community united by our love for God and one another.',
    photos: [],
    outreachCard: null,
    givingBody: 'Your tithes and offerings sustain worship, prayer, outreach and care for families across Manchester.',
  },

  about: {
    title: (
      <>
        A church that <Accent>feels like home.</Accent>
      </>
    ),
    lede: 'A diverse, multi-generational community united by our love for God and one another.',
    image: { src: PLACEHOLDER, alt: 'RCCG The Limelight Church Manchester', position: 'center' },
    storyTitle: <>Building a <span className="font-accent font-normal normal-case italic tracking-normal text-brass-dark">community of faith</span></>,
    story: (
      <>
        <p>
          RCCG The Limelight Church Manchester is a vibrant parish of the Redeemed Christian Church of God. Founded with a passion to bring the light of the gospel to Manchester, we have grown from a small gathering into a thriving church family.
        </p>
        <p>
          Our congregation represents many nations, cultures and walks of life. Whether you are a student, a professional, a family or a retiree, you will find a warm welcome here, with programmes for children, youth, women and men.
        </p>
        <p className="font-display text-[24px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight md:text-[28px]">
          A place of His presence. <span className="font-accent font-normal normal-case italic tracking-normal text-brass-dark">A people of His purpose.</span>
        </p>
      </>
    ),
    pastorsTitle: <>Pastor Muyiwa &amp; Pastor Lydia Oyewo</>,
    pastorsBio: (
      <>
        <p>Pastor Muyiwa and Pastor Lydia Oyewo lead RCCG The Limelight Church Manchester.</p>
      </>
    ),
    pastorsQuote: 'A Place of His Presence, A People of His Purpose.',
    photos: [],
  },

  footer: {
    sundayLine: 'Sunday Worship 9:45am · Thursday Empowerment 6:30pm · 12–14 Midland Street',
    blurb: 'A parish of the Redeemed Christian Church of God, transforming lives through the gospel in Manchester.',
    visitLines: ['12–14 Midland Street', 'Manchester M12 6LB'],
  },
  exploreExtra: [],

  ticker: [
    { text: 'Sundays: Sunday Worship 9:45am', href: '/im-new' },
    { text: 'Thursdays: Midweek Empowerment Service 6:30pm' },
    { text: 'Night Prayers every day, 10–11pm' },
    { text: 'Listen live on Mixlr or watch on YouTube', href: '/watch' },
    { text: '12–14 Midland Street, Manchester M12 6LB' },
  ],

  firstSunday: {
    items: [
      ['When', 'Sundays at 9:45am: prayers, worship and the Word.'],
      ['Where', '12–14 Midland Street, Manchester M12 6LB.'],
      ['Midweek', 'Thursdays at 6:30pm: the Midweek Empowerment Service.'],
    ],
    mapTitle: 'Map to RCCG The Limelight Church Manchester',
    photo: { src: PLACEHOLDER, alt: 'RCCG The Limelight Church Manchester', className: 'object-center' },
  },

  heroes: {
    watch: { src: PLACEHOLDER, alt: 'RCCG The Limelight Church Manchester', position: 'center' },
    contact: { src: PLACEHOLDER, alt: 'RCCG The Limelight Church Manchester', position: 'center' },
    give: { src: PLACEHOLDER, alt: '', position: 'center' },
    imNew: { src: PLACEHOLDER, alt: '', position: 'center' },
    prayer: { src: PLACEHOLDER, alt: '', position: 'center' },
    training: { src: PLACEHOLDER, alt: '', position: 'center' },
    giftAid: { src: PLACEHOLDER, alt: '', position: 'center' },
    events: { src: PLACEHOLDER, alt: '', position: 'center' },
    testimony: { src: PLACEHOLDER, alt: '', position: 'center' },
    believe: { src: PLACEHOLDER, alt: '', position: 'center' },
  },
  contactAddress: ['12–14 Midland Street', 'Manchester M12 6LB'],
  givingReach: 'Manchester',

  outreach: null,
};
