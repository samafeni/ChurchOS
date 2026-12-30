// @ts-check
// Church 2: RCCG The Limelight Church, Manchester (rccgtlcmanchester.org).
// Filled from the charity register (1213328) and the church's two websites
// on 15/12/2026. Anything still "TODO" must come from the church before
// launch: missingValues() lists them, and the deploy refuses to go live
// with any left. Lines marked "confirm" are our best reading of the
// websites and are waiting for the church to say yes.

const TODO = 'TODO';

/** @type {import('../index').ChurchConfig} */
module.exports = {
  id: 'limelight',

  name: 'RCCG The Limelight Church Manchester',
  legalName: 'The Redeemed Christian Church of God (RCCG) The Limelight Church',
  shortName: 'RCCG TLC',
  logoLines: ['THE LIMELIGHT', 'CHURCH'],
  menuLines: ['RCCG The Limelight', 'Church'],
  certificateName: 'The Limelight Church',
  tagline: 'A Place of His Presence, A People of His Purpose.',
  town: 'Manchester',
  region: 'Greater Manchester',
  charityNumber: '1213328',

  domain: 'rccgtlcmanchester.org',
  siteUrl: 'https://rccgtlcmanchester.org',
  email: 'info@rccgtlcmanchester.org', // confirm: admin@ or info@ on the website?
  staffEmailDomain: 'rccgtlcmanchester.org',
  // Pastor Muyiwa (30/12/2026): pastoral care and all reporting for Super Admins only.
  superAdminsOnly: { pastoralCare: true, reports: true },
  pastoralAlertEmails: ['pastorate@rccgtlcmanchester.org'],

  venue: { name: '12–14 Midland Street', street: 'Midland Street', town: 'Manchester', postcode: 'M12 6LB' },
  address: '12–14 Midland Street, Manchester, M12 6LB',
  addressLine: '12–14 Midland Street, Manchester M12 6LB',
  directionsUrl: 'https://maps.app.goo.gl/XAtkw9zC9MKTETCc9',

  serviceTimes: [
    { label: 'Sunday Worship', time: '9:45am' }, // confirm the finish time
    { label: 'Midweek Empowerment Service (Thursday)', time: '6:30pm' },
    { label: 'Daily Night Prayers', time: '10:00pm – 11:00pm' },
  ],
  sundayServices: ['Sunday Worship 9:45am'],
  attendanceServices: ['Sunday Worship', 'Midweek Empowerment Service', 'Midweek Empowerment Service (online)', 'Special service'],
  app: {
    name: 'RCCG The Limelight Church',
    shortName: 'Limelight',
    themeColor: '#16290D',
    backgroundColor: '#F6F8F0',
    lockup: { alt: 'The Limelight Church Manchester, The Redeemed Christian Church of God', width: 533, height: 180 },
  },
  // Every email to the pastorate is also copied to both pastors' own inboxes.
  emailCopies: [{ email: 'pastorate@rccgtlcmanchester.org', copyTo: ['fisjoy2002@yahoo.com', 'oyewolydia@gmail.com'] }],
  // Family thanksgiving: every Sunday 03/01/2027–28/03/2027. The list goes to
  // Pastor Muyiwa (pastorate@ and his own address), Pastor Lydia, and all Super Admins.
  thanksgiving: {
    from: '2027-01-03',
    to: '2027-03-28',
    pastorEmails: ['pastorate@rccgtlcmanchester.org', 'fisjoy2002@yahoo.com', 'oyewolydia@gmail.com'],
  },
  // Quality Assurance: Sunday Worship 9:45–12:30, Midweek Empowerment Service Thursday 6:30–8:30pm,
  // Night Prayers every night 10–11pm.
  qa: {
    sunday: { name: 'Sunday Worship', time: '09:45', minutes: 165 },
    midweek: { name: 'Midweek Empowerment Service', weekday: 'Thu', time: '18:30', minutes: 120 },
    officers: [{ firstName: 'walter' }, { firstName: 'busayo' }],
    // Daily Night Prayers 10–11pm online, with a short QA check each night.
    night: {
      name: 'Night Prayers',
      time: '22:00',
      minutes: 60,
      checklist: {
        name: 'Night Prayers online',
        items: [
          'Prayer link shared with the church',
          'Host joined 10 minutes early',
          'Prayer points ready',
          'Sound tested (no echo)',
          'Started at 10pm',
          'Ended by 11pm',
        ],
      },
    },
    // Starting running orders that fill each service from opening to closing time.
    programme: {
      // Sunday Worship 09:45–12:30 (165 minutes)
      SUNDAY: [
        { label: 'Opening prayer', minutes: 10 },
        { label: 'Praise and worship', minutes: 30 },
        { label: 'Welcome and announcements', minutes: 10 },
        { label: 'Testimonies and thanksgiving', minutes: 20 },
        { label: 'Offering', minutes: 10 },
        { label: 'Special song', minutes: 5 },
        { label: 'Sermon', minutes: 55 },
        { label: 'Altar call and prayer', minutes: 15 },
        { label: 'Closing and benediction', minutes: 10 },
      ],
      // Midweek Empowerment Service, Thursday 18:30–20:30 (120 minutes)
      MIDWEEK: [
        { label: 'Opening prayer', minutes: 10 },
        { label: 'Worship', minutes: 20 },
        { label: 'The Word (Bible study)', minutes: 60 },
        { label: 'Prayer', minutes: 20 },
        { label: 'Closing', minutes: 10 },
      ],
      // Night Prayers, every night 22:00–23:00 (60 minutes)
      NIGHT: [
        { label: 'Opening worship', minutes: 10 },
        { label: 'Prayer points', minutes: 40 },
        { label: 'Closing prayer and grace', minutes: 10 },
      ],
    },
  },
  // Thursday 6:30–8:30pm service; its Teams attendance report is read from 9pm.
  teamsAttendance: { service: 'Midweek Empowerment Service (online)', weekday: 'Thu', fromHour: 21 },
  midweekLine: 'Our Thursday Midweek Empowerment Service (6:30pm)',
  assistantServices: [
    'Sunday 9:45am: Sunday Worship (prayers, worship and the Word)',
    'Thursday 6:30pm: Midweek Empowerment Service (deeper study and fellowship)',
    'Every night 10:00pm–11:00pm: Night Prayers',
    'Services stream live on YouTube and Mixlr. See {site}/events',
  ],

  pastors: {
    lead: 'Pastor Muyiwa Oyewo',
    signatories: ['Pastor Muyiwa Oyewo', 'Pastor Lydia Oyewo'],
    together: 'Pastor Muyiwa & Pastor Lydia Oyewo',
    togetherShort: 'Pastor Muyiwa & Lydia Oyewo',
    textSignOff: 'Pastors Muyiwa & Lydia',
    familiar: 'Pastor Muyiwa', // confirm how members refer to him
    formal: 'Pastor Oyewo',
    assistantLine: 'Pastor Muyiwa Oyewo (with Pastor Lydia Oyewo)',
    youtubeSpeakers: [
      { match: ['muyiwa oyewo', 'pastor muyiwa'], name: 'Pastor Muyiwa Oyewo' },
      { match: ['lydia oyewo', 'pastor lydia'], name: 'Pastor Lydia Oyewo' },
    ],
  },
  assistantFacts: ['Tagline: "A Place of His Presence, A People of His Purpose."'],

  codes: {
    memberPrefix: 'RCCG-TLC',
    referralPrefix: 'RCCG-TLC-REF',
    giftPrefix: 'TLC',
    smsSender: 'RCCGTLC',
  },

  bank: { accountName: 'The Limelight Church RCCG', accountNumber: '37662768', sortCode: '30-99-50' },
  stewardshipGivingUrl: 'https://www.stewardship.org.uk/partners/20734162',
  buildingFundUrl: '',
  stewardshipAccountUrl: 'https://www.stewardship.org.uk/giving-account',

  socialHandle: '@rccglimelightchurch', // confirm: or @rccg_tlcmanchester?
  socialPlatforms: ['YouTube', 'Facebook', 'Instagram'],
  socials: [
    { label: 'YouTube', href: 'https://www.youtube.com/@TheLimelightChurchRCCG' },
    { label: 'Facebook', href: 'https://www.facebook.com/profile.php?id=100090230643116' },
    { label: 'Instagram', href: 'https://www.instagram.com/rccg_tlcmanchester/' }, // confirm
  ],
  facebookUrl: 'https://www.facebook.com/profile.php?id=100090230643116',
  linktreeUrl: 'https://linktr.ee/rccgthelimelightchurch',
  // Off at the church's request (23/12/2026): no WhatsApp community anywhere.
  whatsappCommunityLink: '',
  assistantWhatsapp: '',
  youtubeChannelId: 'UCA9EXYqK-gFEz5iVbHmORbQ',
  youtubeLiveUrl: 'https://www.youtube.com/@TheLimelightChurchRCCG/live',
  // Live audio (the old website's Join Live button).
  mixlrUrl: 'https://rccgtlc-manchester.mixlr.com/',
  // "Limelight General Meeting": weekly series (Wednesdays 13:00-13:30, from
  // 06/01/2027) with no end date, organised by pastorate@rccgtlcmanchester.org
  // (30/12/2026), so the link never expires.
  teamsLink: 'https://teams.microsoft.com/meet/31158992791847?p=rklE21S5hyurBsDwL2',
  // Night Prayers every night 10-11pm on the church Teams meeting, as an event on the website.
  regularEvents: [
    {
      id: 'night-prayers',
      title: 'Night Prayers',
      type: 'PRAYER_NIGHT',
      format: 'ONLINE',
      description: 'Every night from 10pm to 11pm we pray together online on Microsoft Teams. Bring your prayer points and join us. Everyone is welcome.',
      start: { date: '2026-12-30', time: '22:00' },
      minutes: 60,
      rule: 'FREQ=DAILY',
      link: 'teams',
    },
  ],
  youtubeTitleChurchPattern:
    '(rccg\\s+)?(the\\s+)?(limelight church|limelight|tlc)(,?\\s*rccg)?(,?\\s*manchester(,?\\s*uk)?)?|\\bmanchester(,?\\s*uk)?\\b|\\brccg\\b',

  // From the church's own logo: lime green #98C030 (the circle) and dark
  // green #387020 (the lettering and the MANCHESTER bar), as on its websites
  // and socials. Every text/background pair passes WCAG AA (4.5:1).
  theme: {
    paper: '#F6F8F0',
    ivory: '#F6F8F0',
    ivoryLine: '#DCE4CC',
    midnight: '#16290D',
    midnightDeep: '#112008',
    midnightInk: '#0B1705',
    forest: '#387020',
    brass: '#98C030',
    brassLight: '#C4E27E',
    brassDark: '#3D6E1C',
    ink: '#18200F',
    inkSoft: '#465040',
    inkFaint: '#7E8875',
    portraitBackground: 'radial-gradient(120% 90% at 50% 100%,#DDEBC0 0%,#EEF4E0 55%,#F8FAF3 100%)',
    glow: {
      gold: 'linear-gradient(137deg,#E4F2C2 0%,#98C030 48%,#C4E27E 100%)',
      green: 'linear-gradient(137deg,#C8E6A0 0%,#4E8A28 48%,#387020 100%)',
      navy: 'linear-gradient(137deg,#D7ECA8 0%,#387020 48%,#C4E27E 100%)',
    },
  },
  emailColours: { navy: '#16290D', gold: '#7FA52A', ink: '#2A3122', paper: '#F6F8F0' },

  seed: {
    parishId: 'rccg-limelight',
    pastorEmail: 'pastorate@rccgtlcmanchester.org',
    pastorFirstName: 'Muyiwa',
    pastorLastName: 'Oyewo',
    serviceTimesJson: {
      sundayWorship: { start: '09:45' },
      thursdayEmpowerment: { start: '18:30' },
      nightPrayers: { start: '22:00', end: '23:00' },
    },
    brandColorsJson: { green: '#387020', lime: '#98C030' },
    socialLinksJson: { handle: '@rccglimelightchurch', platforms: ['youtube', 'facebook', 'instagram'] },
    events: [
      {
        id: 'recurring-sunday-worship',
        title: 'Sunday Worship',
        description: 'Prayers, worship and the Word for the whole family.',
        type: 'SUNDAY',
        format: 'HYBRID',
        weekday: 0,
        start: '09:45',
        minutes: 150, // confirm
        inPerson: true,
        recurrenceRule: 'FREQ=WEEKLY;BYDAY=SU',
      },
      {
        id: 'recurring-thursday-empowerment',
        title: 'Midweek Empowerment Service',
        description: 'A time of deeper study and fellowship.',
        type: 'MIDWEEK',
        format: 'HYBRID',
        weekday: 4,
        start: '18:30',
        minutes: 90, // confirm
        inPerson: true,
        recurrenceRule: 'FREQ=WEEKLY;BYDAY=TH',
      },
    ],
  },
};
