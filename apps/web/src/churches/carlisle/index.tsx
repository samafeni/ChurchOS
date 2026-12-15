import { CalendarDays, Church, Globe2 } from 'lucide-react';
import { Accent } from '@/components/layout/PageHero';
import type { ChurchContent } from '../types';
import { CleanCarlislePage } from './outreach';
// Imported (not a path) so Next.js adds a tiny blurred preview that shows
// instantly while the full photo arrives.
import heroWorship from '../../../public/images/hero-worship.jpg';

// Church 1: RCCG Carlisle Prayer Chapel. Moved here word for word from the
// pages, so the live site reads exactly as before.
const accent = 'font-accent font-normal normal-case italic tracking-normal';

export const carlisle: ChurchContent = {
  meta: {
    description: 'A Spirit-filled church for all people in Carlisle, Cumbria. Sundays at Botcherby Community Centre: Solemn Service 10am, Celebration Service 11am.',
  },
  pastorsPhoto: { src: '/images/pastors-couple-cut.png', alt: 'Pastor Samuel Afeni and Pastor Christabel Afeni' },

  home: {
    badge: 'SUNDAYS 10AM & 11AM · CARLISLE',
    title: (
      <>
        A church for <span className={`${accent} text-brass-light`}>all</span> people
      </>
    ),
    lede: 'A Spirit-filled family in the heart of Carlisle. Come as you are; you will be welcomed, prayed for, and never alone.',
    heroImage: {
      src: heroWorship,
      alt: 'Members of all ages and backgrounds worshipping together at Botcherby Community Centre',
      className: 'object-[58%_center] md:object-[center_top]',
    },
    glance: [
      ['SUNDAYS', 'Solemn 10am · Celebration 11am'],
      ['WHERE', 'Botcherby Community Centre, CA1 2UE'],
      ['MIDWEEK', 'Bible Study · Wed 7pm, online'],
    ],
    stats: [
      { icon: Church, n: '2023', label: 'Planted in Carlisle', sub: 'Our local branch' },
      { icon: CalendarDays, n: '2', label: 'Sunday services', sub: 'Solemn 10am · Celebration 11am' },
      { icon: Globe2, n: '190+', label: 'Countries worldwide', sub: 'The RCCG family' },
    ],
    welcomeTitle: (
      <>
        A home for every heart, <span className={`${accent} text-brass-dark`}>a place to belong</span>
      </>
    ),
    welcome: (
      <>
        <p className="mt-5 max-w-[520px] text-[19px] leading-relaxed text-[#3E4456]">
          We are a vibrant, multicultural Christian community in the heart of Carlisle, committed to worship, prayer, and making a lasting difference in our city. Whether you are taking your first steps of faith or have walked with God for decades, you are welcome here.
        </p>
        <p className="mt-4 max-w-[520px] text-[19px] leading-relaxed text-[#3E4456]">
          As part of the Redeemed Christian Church of God, one of the world&apos;s largest church families, we carry a simple, powerful conviction: <strong className="font-semibold text-midnight">every person matters to God.</strong>
        </p>
      </>
    ),
    welcomeImage: {
      src: '/images/hero-lake.jpg',
      alt: 'The RCCG Carlisle Prayer Chapel church family together at a summer picnic in the Lake District',
      className: 'object-[center_65%]',
    },
    pastorsTitle: <>Pastor Samuel &amp; Pastor Christabel Afeni</>,
    pastorsQuote: 'Come as you are. Leave transformed.',
    pastorsBlurb:
      'Our lead pastors have been in full-time ministry since 2009, serving across Africa and Europe. They pioneered this church from the ground up, with obedience, prayer and a willingness to go where God called.',
    gatherIntro: 'Two Sunday services, two styles of worship, one church family. Come to whichever suits you, or stay for both.',
    // Time pills in the style of the church's printed flyers.
    schedule: [
      { day: 'Sunday', time: '10:00 – 11:00am', tone: 'bg-midnight-deep', name: 'Solemn Service', body: 'A quiet, reverent gathering for worship and the Word. Coffee and fellowship follow.' },
      { day: 'Sunday', time: '11:00am – 1:00pm', tone: 'bg-brass text-midnight', name: 'Celebration Service', body: 'Vibrant praise, prayer and preaching for the whole family. Opens with Sunday School, 11:00 – 11:30.' },
      { day: 'Mon – Fri', time: '6:00 – 6:30am', tone: 'bg-forest', name: 'Tongues & Declaration Call', body: 'Start the day in prayer together.' },
      { day: 'Wednesday', time: '7:00 – 8:00pm', tone: 'bg-forest', name: 'Midweek Service', body: 'Online via Microsoft Teams. All are welcome to join.' },
      { day: '3rd Saturday', time: '2:00 – 4:00pm', tone: 'bg-forest', name: 'Clean Carlisle', body: 'Our monthly community clean-up. Meet at the centre; kit provided.' },
      { day: 'Last Saturday', time: '6:00 – 9:00pm', tone: 'bg-brass text-midnight', name: 'Revival Tent', body: 'Three hours of praying in the Holy Spirit. On site and live online.' },
    ],
    lifeEyebrow: 'LIFE AT THE CHAPEL',
    lifeIntro: 'Baptisms, outings and friendships that carry on long after the benediction.',
    photos: [
      { src: '/images/baptism.jpg', alt: 'A newly baptised member with friends from the church', caption: 'Baptism day', className: 'h-64 md:col-span-2 md:row-span-2 md:h-full', position: 'center 30%' },
      { src: '/images/sunday-service.jpg', alt: 'Members listening during a Sunday service', caption: 'Sunday service', className: 'h-64 md:h-[230px]', position: 'center 35%' },
      { src: '/images/outing.jpg', alt: 'Smiling church members together on a summer outing by a lake', caption: 'Summer outing', className: 'h-64 md:h-[230px]', position: 'center' },
    ],
    outreachCard: {
      href: '/clean-carlisle',
      eyebrow: 'SERVING OUR CITY',
      title: (
        <>
          Clean Carlisle. <span className={`${accent} text-brass-light`}>Love your streets.</span>
        </>
      ),
      body: 'Join our community clean-ups. Neighbours, families and friends all welcome.',
      cta: 'Volunteer with us',
      image: {
        src: '/images/clean-group.jpg',
        alt: 'Clean Carlisle volunteers of all ages gathered before a community clean-up',
        className: 'object-[center_60%]',
      },
    },
    givingBody: 'Every gift brings us closer to a permanent home. Give through your own Stewardship account. UK taxpayers add 25% with Gift Aid, at no cost.',
  },

  about: {
    title: (
      <>
        God chose Carlisle. <Accent>And a team answered the call.</Accent>
      </>
    ),
    lede: 'Different languages, different stories, one family, gathered in the heart of Cumbria since June 2023.',
    image: { src: '/images/worship.jpg', alt: 'Members worshipping together at Botcherby Community Centre', position: '60% center' },
    storyTitle: <>Planted in <span className="font-accent font-normal normal-case italic tracking-normal text-brass-dark">June 2023</span></>,
    story: (
      <>
        <p>
          In June 2023, a team led by Pastor and Pastor Mrs Akinde of RCCG Kingdom Life Assembly, Doncaster came to Carlisle to plant a new church. RCCG Carlisle Prayer Chapel held its first service at Greystone Community Centre, and something began.
        </p>
        <p>
          Today, we gather every Sunday at Botcherby Community Centre, Victoria Road, CA1 2UE. People come from across Carlisle and beyond. Different languages, different stories, one family.
        </p>
        <p className="font-display text-[24px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight md:text-[28px]">
          We exist to worship God, make disciples, and serve this city. We are still young. We are still growing. <span className="font-accent font-normal normal-case italic tracking-normal text-brass-dark">And we are just getting started.</span>
        </p>
      </>
    ),
    pastorsTitle: <>Pastor Samuel &amp; Pastor Christabel Afeni</>,
    pastorsBio: (
      <>
        <p>
          Pastor Samuel and Pastor Mrs Christabel Afeni have been in full-time ministry since 2009. They have served across Africa and Europe: in city churches, in rural missions, in rooms with thousands, in rooms with hundreds, and in rooms with a handful.
        </p>
        <p>They pioneered this church from the ground up, with obedience, prayer, and a willingness to go where God called.</p>
        <p>They are also parents to three children who carry the vision in their very names: Sampraise, Sampeace and Samprecious.</p>
      </>
    ),
    pastorsQuote: 'Come as you are. Leave transformed.',
    photos: [
      ['/images/baptism.jpg', 'A newly baptised member with friends from the church', 'center 30%'],
      ['/images/sunday-service.jpg', 'Members listening during a Sunday service', 'center 35%'],
      ['/images/outing.jpg', 'Church members on a summer outing by a lake', 'center'],
    ],
  },

  footer: {
    sundayLine: 'Solemn Service 10am · Celebration Service 11am · Botcherby Community Centre',
    blurb: 'A Spirit-filled church for all people, in the heart of Carlisle.',
    visitLines: ['Botcherby Community Centre', 'Victoria Road, Carlisle CA1 2UE'],
  },
  exploreExtra: [{ href: '/clean-carlisle', label: 'Clean Carlisle' }],

  ticker: [
    { text: 'Sundays: Solemn Service 10am · Celebration Service 11am', href: '/im-new' },
    { text: 'Sunday School from 11am' },
    { text: 'Wednesday Bible Study 7pm, online' },
    { text: 'Clean Carlisle: 3rd Saturday of the month, 2–4pm', href: '/clean-carlisle' },
    { text: 'Revival Tent: last Saturday of the month, 6–9pm, on site and online', href: '/events' },
    { text: 'Botcherby Community Centre, Victoria Road, CA1 2UE' },
  ],

  firstSunday: {
    items: [
      ['When', 'Sundays. Solemn Service 10:00 to 11:00am, a quiet, reverent hour. Celebration Service 11:00am to 1:00pm, joyful and vibrant, opening with Sunday School.'],
      ['Where', 'Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE.'],
      ['Coffee', 'Coffee and fellowship from 10:45am, between the two services.'],
    ],
    mapTitle: 'Map to Botcherby Community Centre',
    photo: { src: '/images/sunday-service.jpg', alt: 'Members at a Sunday service', className: 'object-[center_35%]' },
  },

  heroes: {
    watch: { src: '/images/hero-worship.jpg', alt: 'A Sunday service at Botcherby Community Centre', position: 'center 40%' },
    contact: { src: '/images/clean-trio.jpg', alt: 'Smiling volunteers outside Botcherby Community Centre', position: 'center 35%' },
    give: { src: '/images/hero-lake.jpg', alt: 'The church family together at a summer picnic', position: 'center 60%' },
    imNew: { src: '/images/hero-lake.jpg', alt: 'The church family at a summer picnic in the Lake District', position: 'center 62%' },
    prayer: { src: '/images/worship.jpg', alt: 'Members worshipping and praying together', position: '60% center' },
    training: { src: '/images/clean-youth.jpg', alt: 'Young people from the church serving together', position: 'center 35%' },
    giftAid: { src: '/images/outing.jpg', alt: 'Church members on a summer outing', position: 'center 40%' },
    events: { src: '/images/outing.jpg', alt: 'Church members on a summer outing', position: 'center 40%' },
    testimony: { src: '/images/baptism.jpg', alt: 'A newly baptised member with friends from the church', position: 'center 25%' },
    believe: { src: '/images/sunday-service.jpg', alt: 'Members listening during a Sunday service', position: 'center 35%' },
  },
  contactAddress: ['Botcherby Community Centre', 'Victoria Road, Carlisle CA1 2UE'],
  givingReach: 'Carlisle',

  outreach: {
    slug: 'clean-carlisle',
    name: 'Clean Carlisle',
    metadata: {
      title: 'Clean Carlisle — RCCG Carlisle Prayer Chapel',
      description: 'Join our community clean-ups around Carlisle. Volunteers of every age and background welcome.',
    },
    Page: CleanCarlislePage,
  },
};
