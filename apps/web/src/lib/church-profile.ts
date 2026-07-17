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
  email: 'pastor@rccgcarlisle.org',
  whatsappCommunityLink: 'https://chat.whatsapp.com/EvqeSAnlJ6mCsoXNFLmHEj',
  socialHandle: '@rccgcarlisle',
  socialPlatforms: ['YouTube', 'Facebook', 'Instagram', 'TikTok'],
  serviceTimes: [
    { label: 'Sunday School', time: '11:00am – 11:30am' },
    { label: 'Sunday Worship', time: '11:30am – 1:00pm' },
    { label: 'Wednesday Midweek (Online, Teams)', time: '7:00pm – 8:00pm' },
  ],
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Botcherby+Community+Centre+Victoria+Road+Carlisle+CA1+2UE',
} as const;
