// Static identity content — name, tagline, service times, address, socials.
// The values come from @churchos/church-config (one file per church, picked
// by NEXT_PUBLIC_CHURCH_ID at build time); this keeps the shape the pages
// already use. ParishSettings (apps/api) stores the same facts for the
// admin-facing Settings screen; if the church ever needs to edit these from
// the admin portal and have the public site reflect it live, that's a
// "public parish profile" read endpoint to add later — deliberately not
// built now since nothing today needs it to be dynamic.
import { church } from '@churchos/church-config';

// A link the church hasn't sent yet (empty or TODO) counts as no link, so
// pages can leave it out instead of pointing nowhere.
const link = (url: string) => (/^https:\/\//.test(url) ? url : '');

export const churchProfile = {
  name: church.name,
  tagline: church.tagline,
  address: church.address,
  charityNumber: church.charityNumber,
  email: church.email,
  facebookUrl: church.facebookUrl,
  whatsappCommunityLink: link(church.whatsappCommunityLink),
  // The Pastor's Assistant on WhatsApp (digits only, no +). Empty until the
  // number is bought and approved by Meta; the green button appears once set.
  assistantWhatsapp: church.assistantWhatsapp,
  socialHandle: church.socialHandle,
  socialPlatforms: church.socialPlatforms,
  serviceTimes: church.serviceTimes,
  directionsUrl: church.directionsUrl,
  // Bank details for direct-transfer giving are meant to be public — unlike
  // the rest of ParishSettings (which also holds feature flags and is
  // admin-only), churches routinely publish these openly for donors.
  bankDetails: church.bank,
  // Giving is handled by Stewardship (no card payments on this site). These
  // are the church's own links, as published on its Linktree.
  stewardshipGivingUrl: link(church.stewardshipGivingUrl),
  buildingFundUrl: link(church.buildingFundUrl),
  linktreeUrl: link(church.linktreeUrl),
  // Where members open or sign in to their own Stewardship Giving Account.
  stewardshipAccountUrl: church.stewardshipAccountUrl,
  socials: church.socials,
};
