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
  tagline: 'raising the new breed',
  town: 'Manchester',
  region: 'Greater Manchester',
  charityNumber: '1213328',

  domain: 'rccgtlcmanchester.org',
  siteUrl: 'https://rccgtlcmanchester.org',
  email: 'info@rccgtlcmanchester.org', // confirm: admin@ or info@ on the website?
  staffEmailDomain: 'rccgtlcmanchester.org',
  pastoralAlertEmails: ['pastorate@rccgtlcmanchester.org'],

  venue: { name: '12–14 Midland Street', street: 'Midland Street', town: 'Manchester', postcode: 'M12 6LB' },
  address: '12–14 Midland Street, Manchester, M12 6LB',
  addressLine: '12–14 Midland Street, Manchester M12 6LB',
  directionsUrl: 'https://maps.app.goo.gl/XAtkw9zC9MKTETCc9',

  serviceTimes: [
    { label: 'Sunday Worship', time: '9:00am' }, // confirm the finish time
    { label: 'Midweek Empowerment Service (Thursday)', time: '6:30pm' },
    { label: 'Daily Night Prayers', time: '10:00pm – 11:00pm' },
  ],
  sundayServices: ['Sunday Worship 9am'],
  midweekLine: 'Our Thursday Midweek Empowerment Service (6:30pm)',
  assistantServices: [
    'Sunday 9:00am: Sunday Worship (prayers, worship and the Word)',
    'Thursday 6:30pm: Midweek Empowerment Service (deeper study and fellowship)',
    'Every night 10:00pm–11:00pm: Night Prayers',
    'Services stream live on YouTube and Mixlr. See {site}/events',
  ],

  pastors: {
    lead: 'Pastor Muyiwa Oyewo',
    signatories: ['Pastor Muyiwa Oyewo'],
    together: 'Pastor Muyiwa Oyewo', // confirm: is a co-pastor named alongside him?
    togetherShort: 'Pastor Muyiwa Oyewo',
    textSignOff: 'Pastor Muyiwa',
    familiar: 'Pastor Muyiwa', // confirm how members refer to him
    formal: 'Pastor Oyewo',
    assistantLine: 'Pastor Muyiwa Oyewo',
    youtubeSpeakers: [{ match: ['muyiwa oyewo', 'pastor muyiwa'], name: 'Pastor Muyiwa Oyewo' }],
  },
  assistantFacts: ['Motto: "raising the new breed."'],

  codes: {
    memberPrefix: 'RCCG-TLC',
    referralPrefix: 'RCCG-TLC-REF',
    giftPrefix: 'TLC',
    smsSender: 'RCCGTLC',
  },

  bank: { accountName: TODO, accountNumber: TODO, sortCode: TODO },
  stewardshipGivingUrl: TODO,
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
  linktreeUrl: TODO,
  whatsappCommunityLink: TODO,
  assistantWhatsapp: '',
  youtubeChannelId: TODO,
  youtubeLiveUrl: 'https://www.youtube.com/@TheLimelightChurchRCCG/live',
  youtubeTitleChurchPattern:
    '(rccg\\s+)?(the\\s+)?(limelight church|limelight|tlc)(,?\\s*rccg)?(,?\\s*manchester(,?\\s*uk)?)?|\\bmanchester(,?\\s*uk)?\\b|\\brccg\\b',

  seed: {
    parishId: 'rccg-limelight',
    pastorEmail: 'pastorate@rccgtlcmanchester.org',
    pastorFirstName: 'Muyiwa',
    pastorLastName: 'Oyewo',
    serviceTimesJson: {
      sundayWorship: { start: '09:00' },
      thursdayEmpowerment: { start: '18:30' },
      nightPrayers: { start: '22:00', end: '23:00' },
    },
    brandColorsJson: { navy: '#1A1A2E' },
    socialLinksJson: { handle: '@rccglimelightchurch', platforms: ['youtube', 'facebook', 'instagram'] },
    events: [
      {
        id: 'recurring-sunday-worship',
        title: 'Sunday Worship',
        description: 'Prayers, worship and the Word for the whole family.',
        type: 'SUNDAY',
        format: 'HYBRID',
        weekday: 0,
        start: '09:00',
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
