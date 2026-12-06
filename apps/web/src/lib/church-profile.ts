// Static identity content — name, tagline, service times, address, socials.
// This rarely changes and originates directly from the spec (§1.1, §1.5),
// so it lives here as frontend constants rather than a live API call.
// ParishSettings (apps/api) stores the same facts for the admin-facing
// Settings screen; if the church ever needs to edit these from the admin
// portal and have the public site reflect it live, that's a "public parish
// profile" read endpoint to add later — deliberately not built now since
// nothing today needs it to be dynamic.
export const churchProfile = {
  name: 'RCCG Carlisle Prayer Chapel',
  tagline: '...a church for all people',
  address: 'Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE',
  charityNumber: '1217433',
  email: 'hello@rccgcarlisle.org',
  facebookUrl: 'https://www.facebook.com/rccgcarlisle',
  whatsappCommunityLink: 'https://chat.whatsapp.com/EvqeSAnlJ6mCsoXNFLmHEj',
  // The Pastor's Assistant on WhatsApp (digits only, no +). Empty until the
  // number is bought and approved by Meta; the green button appears once set.
  assistantWhatsapp: '',
  socialHandle: '@rccgcarlisle',
  socialPlatforms: ['YouTube', 'Facebook', 'Instagram', 'TikTok'],
  serviceTimes: [
    { label: 'Solemn Service', time: '10:00am – 11:00am' },
    { label: 'Celebration Service', time: '11:00am – 1:00pm' },
    { label: 'Sunday School', time: '11:00am – 11:30am' },
    { label: 'Wednesday Midweek (Online, Teams)', time: '7:00pm – 8:00pm' },
  ],
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Botcherby+Community+Centre+Victoria+Road+Carlisle+CA1+2UE',
  // Bank details for direct-transfer giving are meant to be public — unlike
  // the rest of ParishSettings (which also holds feature flags and is
  // admin-only), churches routinely publish these openly for donors.
  bankDetails: {
    accountName: 'RCCG CARLISLE PRAYER CHAPEL',
    accountNumber: '25284962',
    sortCode: '30-99-50',
  },
  // Giving is handled by Stewardship (no card payments on this site). These
  // are the church's own links, as published on its Linktree.
  stewardshipGivingUrl: 'https://www.stewardship.org.uk/partners/rccgcarlisle',
  buildingFundUrl: 'https://www.stewardship.org.uk/pages/buildingcarlisle',
  linktreeUrl: 'https://linktr.ee/rccgcarlisle',
  // Where members open or sign in to their own Stewardship Giving Account.
  stewardshipAccountUrl: 'https://www.stewardship.org.uk/giving-account',
  socials: [
    { label: 'YouTube', href: 'https://www.youtube.com/@rccgcarlisle' },
    { label: 'Facebook', href: 'https://www.facebook.com/rccgcarlisle' },
    { label: 'Instagram', href: 'https://www.instagram.com/rccgcarlisle' },
    { label: 'TikTok', href: 'https://www.tiktok.com/@rccgcarlisle' },
  ],
} as const;
