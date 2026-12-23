// @ts-check
// Church 1: RCCG Carlisle Prayer Chapel (live at rccgcarlisle.org).
// Every value here was moved out of the code unchanged; edit with care,
// because the live site, emails, codes and assistant all read from it.

/** @type {import('../index').ChurchConfig} */
module.exports = {
  id: 'carlisle',

  name: 'RCCG Carlisle Prayer Chapel',
  legalName: 'The Redeemed Christian Church of God (RCCG) Carlisle Prayer Chapel',
  shortName: 'RCCG CPC',
  logoLines: ['CARLISLE', 'PRAYER CHAPEL'],
  menuLines: ['RCCG Carlisle', 'Prayer Chapel'],
  certificateName: 'Carlisle Prayer Chapel',
  tagline: '...a church for all people',
  town: 'Carlisle',
  region: 'Cumbria',
  charityNumber: '1217433',

  domain: 'rccgcarlisle.org',
  siteUrl: 'https://rccgcarlisle.org',
  email: 'hello@rccgcarlisle.org',
  staffEmailDomain: 'rccgcarlisle.org',
  pastoralAlertEmails: ['samuel.afeni@rccgcarlisle.org', 'christabel.afeni@rccgcarlisle.org'],

  venue: { name: 'Botcherby Community Centre', street: 'Victoria Road', town: 'Carlisle', postcode: 'CA1 2UE' },
  address: 'Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE',
  addressLine: 'Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE',
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Botcherby+Community+Centre+Victoria+Road+Carlisle+CA1+2UE',

  serviceTimes: [
    { label: 'Solemn Service', time: '10:00am – 11:00am' },
    { label: 'Celebration Service', time: '11:00am – 1:00pm' },
    { label: 'Sunday School', time: '11:00am – 11:30am' },
    { label: 'Wednesday Midweek (Online, Teams)', time: '7:00pm – 8:00pm' },
  ],
  sundayServices: ['Solemn Service 10am', 'Celebration Service 11am'],
  midweekLine: 'Our Wednesday Bible Study (online, 7pm)',
  assistantServices: [
    'Sunday 10:00am–11:00am: 1st Solemn Service (quiet, reverent worship and the Word)',
    'Sunday 11:00am–1:00pm: 2nd Celebration Service (vibrant praise, prayer and preaching for the whole family)',
    'Sunday School: 11:00am–11:30am during the Celebration Service',
    'Wednesday 7:00pm–8:00pm: Midweek Service online on Microsoft Teams (all welcome; link on {site}/events)',
    '3rd Saturday each month: Clean Carlisle community clean-up. Last Saturday: Revival Tent. See {site}/events',
  ],

  pastors: {
    lead: 'Pastor Samuel Afeni',
    signatories: ['Pastor Samuel Afeni', 'Pastor Christabel Afeni'],
    together: 'Pastor Samuel & Pastor Christabel Afeni',
    togetherShort: 'Pastor Samuel & Christabel Afeni',
    textSignOff: 'Pastors Samuel & Christabel',
    familiar: 'Pastor Sam',
    formal: 'Pastor Afeni',
    assistantLine: 'Pastor Samuel Afeni (with Pastor Christabel Afeni)',
    youtubeSpeakers: [
      { match: ['samuel afeni', 'sam afeni'], name: 'Pastor Samuel Afeni' },
      { match: ['christabel afeni'], name: 'Pastor Christabel Afeni' },
    ],
  },
  assistantFacts: ['Planted 2023. "A church for all people."'],

  codes: {
    memberPrefix: 'RCCG-CPC',
    referralPrefix: 'RCCG-CPC-REF',
    giftPrefix: 'CPC',
    smsSender: 'RCCGCPC',
  },

  bank: { accountName: 'RCCG CARLISLE PRAYER CHAPEL', accountNumber: '25284962', sortCode: '30-99-50' },
  stewardshipGivingUrl: 'https://www.stewardship.org.uk/partners/rccgcarlisle',
  buildingFundUrl: 'https://www.stewardship.org.uk/pages/buildingcarlisle',
  stewardshipAccountUrl: 'https://www.stewardship.org.uk/giving-account',

  socialHandle: '@rccgcarlisle',
  socialPlatforms: ['YouTube', 'Facebook', 'Instagram', 'TikTok'],
  socials: [
    { label: 'YouTube', href: 'https://www.youtube.com/@rccgcarlisle' },
    { label: 'Facebook', href: 'https://www.facebook.com/rccgcarlisle' },
    { label: 'Instagram', href: 'https://www.instagram.com/rccgcarlisle' },
    { label: 'TikTok', href: 'https://www.tiktok.com/@rccgcarlisle' },
  ],
  facebookUrl: 'https://www.facebook.com/rccgcarlisle',
  linktreeUrl: 'https://linktr.ee/rccgcarlisle',
  whatsappCommunityLink: 'https://chat.whatsapp.com/EvqeSAnlJ6mCsoXNFLmHEj',
  assistantWhatsapp: '',
  youtubeChannelId: 'UCrRhO-DdS6BmFDG4GIocjBw',
  youtubeLiveUrl: 'https://www.youtube.com/@rccgcarlisle/live',
  teamsLink: 'https://teams.microsoft.com/meet/367810943632546?p=ujKcqiuWZr0jETqvtS',
  youtubeTitleChurchPattern:
    '(rccg\\s+)?(carlisle prayer chapel|prayer chapel|kingdom life sanctuary|kls)(,?\\s*rccg)?(,?\\s*carlisle(,?\\s*uk)?)?|\\bcarlisle(,?\\s*uk)?\\b|\\brccg\\b',

  // Navy, brass and forest green: the 2026 redesign palette.
  theme: {
    paper: '#FAF6EC',
    ivory: '#FAF6EC',
    ivoryLine: '#E6DDC7',
    midnight: '#0E1E45',
    midnightDeep: '#0A1636',
    midnightInk: '#09132E',
    forest: '#0B4D2C',
    brass: '#C8922A',
    brassLight: '#E8C77A',
    brassDark: '#8A6416',
    ink: '#181B2E',
    inkSoft: '#4B4F68',
    inkFaint: '#8589A3',
    portraitBackground: 'radial-gradient(120% 90% at 50% 100%,#F1E6CC 0%,#F7F1E3 55%,#FBF8F1 100%)',
    glow: {
      gold: 'linear-gradient(137deg,#F3DDA4 0%,#C8922A 48%,#E8C77A 100%)',
      green: 'linear-gradient(137deg,#C8E6A0 0%,#1E7A4A 48%,#0B4D2C 100%)',
      navy: 'linear-gradient(137deg,#9FB4EE 0%,#2D4BA0 48%,#E8C77A 100%)',
    },
  },
  emailColours: { navy: '#14213D', gold: '#C9A24A', ink: '#2B3142', paper: '#F7F3EA' },

  seed: {
    parishId: 'rccg-carlisle',
    pastorEmail: 'pastor@rccgcarlisle.org',
    pastorFirstName: 'Samuel',
    pastorLastName: 'Afeni',
    serviceTimesJson: {
      solemnService: { start: '10:00', end: '11:00' },
      sundaySchool: { start: '11:00', end: '11:30' },
      celebrationService: { start: '11:00', end: '13:00' },
      wednesdayMidweek: { start: '19:00', end: '20:00', format: 'ONLINE' },
    },
    brandColorsJson: { navy: '#1A237E', green: '#2E7D32', red: '#C62828', gold: '#F9A825' },
    socialLinksJson: { handle: '@rccgcarlisle', platforms: ['youtube', 'facebook', 'instagram', 'tiktok'] },
    events: [
      {
        id: 'recurring-sunday-worship',
        title: 'Celebration Service',
        description: 'Joyful, vibrant praise, prayer and preaching for the whole family. Sunday School runs from 11:00 to 11:30.',
        type: 'SUNDAY',
        format: 'HYBRID',
        weekday: 0,
        start: '11:00',
        minutes: 120,
        inPerson: true,
        recurrenceRule: 'FREQ=WEEKLY;BYDAY=SU',
      },
      {
        id: 'recurring-sunday-solemn',
        title: 'Solemn Service',
        description: 'A quiet, reverent hour of worship, hymns and the Word, followed by coffee and fellowship.',
        type: 'SUNDAY',
        format: 'IN_PERSON',
        weekday: 0,
        start: '10:00',
        minutes: 60,
        inPerson: true,
        recurrenceRule: 'FREQ=WEEKLY;BYDAY=SU',
      },
      {
        id: 'recurring-wednesday-midweek',
        title: 'Wednesday Midweek',
        type: 'MIDWEEK',
        format: 'ONLINE',
        weekday: 3,
        start: '19:00',
        minutes: 60,
        inPerson: false,
        recurrenceRule: 'FREQ=WEEKLY;BYDAY=WE',
      },
    ],
  },
};
