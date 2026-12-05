import { BadRequestException } from '@nestjs/common';

export interface AddressInput {
  addressLine1?: string | null;
  postcode?: string | null;
  townCity?: string | null;
  country?: string | null;
}

const isUk = (country?: string | null) => !country || country.toUpperCase() === 'GB';

// One address, UK or overseas, checked and tidied. UK addresses need a
// postcode; overseas ones need a town or city (their postal code is
// optional). `matchPostcode` is what household matching uses in place of
// a UK postcode, so overseas families still link together.
export function tidyAddress(a: AddressInput, required: boolean) {
  const line1 = a.addressLine1?.trim() || null;
  const country = isUk(a.country) ? null : a.country!.trim().toUpperCase().slice(0, 2);
  const town = a.townCity?.trim() || null;
  const postcode = a.postcode?.trim().toUpperCase() || null;
  if (required && !line1) throw new BadRequestException('Please add the first line of your address.');
  if (line1 && !country && !postcode) throw new BadRequestException('Please add your postcode.');
  if (line1 && country && !town) throw new BadRequestException('Please add your town or city.');
  const full = line1 ? [line1, town, postcode, country ? new Intl.DisplayNames(['en'], { type: 'region' }).of(country) : null].filter(Boolean).join(', ') : null;
  const matchPostcode = country ? `${country}${postcode || town || ''}` : postcode ?? '';
  return { addressLine1: line1, postcode, townCity: country ? town : null, country, address: full, matchPostcode };
}
