import { CalendarDays, Church, Globe2 } from 'lucide-react';
import { Accent } from '@/components/layout/PageHero';
import type { ChurchContent } from '../types';
import heroPraise from '../../../public/images/limelight/praise-team.jpg';

// Church 2: RCCG The Limelight Church, Manchester. Wording from the church's
// own websites (rccgtlcmanchester.org, rccgthelimelightchurch.org), read on
// 15/12/2026. The pastors' photo was supplied on 16/12/2026 (background
// removed). Other photos are from the church's own Instagram
// (@rccg_tlcmanchester, Nov–Dec 2026), cropped to drop the logo watermark,
// and from the church's media folder (17/12/2026). Photos of children are
// used with parents' permission, confirmed by the church on 17/12/2026.
const accent = 'font-accent font-normal normal-case italic tracking-normal';
const IMG = '/images/limelight';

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
    heroImage: { src: heroPraise, alt: 'The praise team leading worship at RCCG The Limelight Church Manchester', className: 'object-[60%_center]' },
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
    welcomeImage: { src: `${IMG}/welcome-family.jpg`, alt: 'A mother and her young daughter smiling together at church', className: 'object-[center_30%]' },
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
    photos: [
      { src: `${IMG}/joyful-worship.jpg`, alt: 'Members worshipping joyfully during a Sunday service', caption: 'Sunday worship', className: 'h-64 md:col-span-2 md:row-span-2 md:h-full', position: 'center 35%' },
      { src: `${IMG}/band.jpg`, alt: 'Church musicians on saxophone and bass guitar', caption: 'Our musicians', className: 'h-64 md:h-[230px]', position: 'center 35%' },
      { src: `${IMG}/fellowship.jpg`, alt: 'Two members laughing together after the service', caption: 'Fellowship', className: 'h-64 md:h-[230px]', position: 'center 30%' },
      { src: `${IMG}/children-games.jpg`, alt: 'Children playing a circle game with a leader in the church hall', caption: "Children's games", className: 'h-64 md:h-[230px]', position: 'center 55%' },
      { src: `${IMG}/kids-party.jpg`, alt: 'Children enjoying snacks together at a church party', caption: "Kids' party", className: 'h-64 md:h-[230px]', position: 'center 45%' },
      { src: `${IMG}/food-bank-team.jpg`, alt: 'Church volunteers with bags of food for the food bank', caption: 'Food bank', className: 'h-64 md:h-[230px]', position: 'center 45%' },
    ],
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
    image: { src: `${IMG}/congregation.jpg`, alt: 'The congregation worshipping together at RCCG The Limelight Church Manchester', position: 'center 30%' },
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
    photos: [
      [`${IMG}/dancing.jpg`, 'A member rejoicing during worship', 'center 30%'],
      [`${IMG}/mother-and-baby.jpg`, 'A mother and her baby at a Sunday service', '30% 30%'],
      [`${IMG}/worship-tambourine.jpg`, 'Men worshipping with a tambourine', 'center 35%'],
    ],
  },

  footer: {
    sundayLine: 'Sunday Worship 9:45am · Thursday Empowerment 6:30pm · 12–14 Midland Street',
    blurb: 'A parish of the Redeemed Christian Church of God, transforming lives through the gospel in Manchester.',
    visitLines: ['12–14 Midland Street', 'Manchester M12 6LB'],
  },
  exploreExtra: [],

  // The church's logo with its lettering turned light (and the MANCHESTER bar
  // lime) so it reads on the dark green header and footer. Original:
  // /images/limelight/logo.png.
  logo: { src: `${IMG}/logo-on-dark.png`, alt: 'The Limelight Church Manchester, The Redeemed Christian Church of God', width: 533, height: 180 },
  logoOnLight: { src: `${IMG}/logo.png`, alt: 'The Limelight Church Manchester, The Redeemed Christian Church of God', width: 533, height: 180 },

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
    photo: { src: `${IMG}/sisters.jpg`, alt: 'Two young sisters at a church event', className: 'object-[center_40%]' },
  },

  heroes: {
    watch: { src: `${IMG}/preaching.jpg`, alt: 'The Word being preached at a Sunday service', position: 'center 35%' },
    contact: { src: `${IMG}/group-selfie.jpg`, alt: 'Smiling church members together outside the church', position: 'center 35%' },
    give: { src: `${IMG}/food-parcels.jpg`, alt: 'Volunteers packing food parcels for families', position: 'center 15%' },
    imNew: { src: `${IMG}/greeting.jpg`, alt: 'Members welcoming one another at a Sunday service', position: 'center 30%' },
    prayer: { src: `${IMG}/prayer.jpg`, alt: 'A man kneeling in prayer', position: 'center 55%' },
    training: { src: `${IMG}/conference-panel.jpg`, alt: 'A panel discussion at a church conference', position: 'center 40%' },
    giftAid: { src: `${IMG}/food-bank.jpg`, alt: 'Volunteers at the church food bank', position: 'center 30%' },
    events: { src: `${IMG}/worship-night.jpg`, alt: 'A worship night on the church stage', position: 'center 30%' },
    testimony: { src: `${IMG}/testimony.jpg`, alt: 'A member sharing a testimony on stage', position: 'center 45%' },
    believe: { src: `${IMG}/hand-raised.jpg`, alt: 'A worshipper with his hand raised', position: 'center 30%' },
  },
  contactAddress: ['12–14 Midland Street', 'Manchester M12 6LB'],
  givingReach: 'Manchester',

  outreach: null,
};
