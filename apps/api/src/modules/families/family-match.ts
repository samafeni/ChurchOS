import { randomInt } from 'crypto';
import { church } from '@churchos/church-config';

// Smart family registration — matching rules.
//
// Two registrations belong to the same household when ALL of these match
// after normalising: surname, postcode and first line of address. Nothing is
// ever shown to the person filling in the form; matching happens quietly on
// the server and admins can unlink a household at any time.

const ADDRESS_WORDS: Record<string, string> = {
  road: 'rd',
  street: 'st',
  avenue: 'ave',
  drive: 'dr',
  close: 'cl',
  crescent: 'cres',
  lane: 'ln',
  court: 'ct',
  place: 'pl',
  gardens: 'gdns',
  terrace: 'ter',
  square: 'sq',
  apartment: 'flat',
  apt: 'flat',
};

export function normaliseSurname(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

// UK postcodes: compare without spaces, upper-case ("ca1 2ue" = "CA12UE").
export function normalisePostcode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// "12, Victoria Road" = "12 Victoria Rd" = "12 victoria road."
export function normaliseAddressLine(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => ADDRESS_WORDS[w] ?? w)
    .join(' ');
}

export function householdMatchKey(surname: string, postcode: string, addressLine1: string): string | null {
  const s = normaliseSurname(surname);
  const p = normalisePostcode(postcode);
  const a = normaliseAddressLine(addressLine1);
  if (!s || p.length < 5 || !a) return null;
  return `${s}|${p}|${a}`;
}

// Same child = same first name (normalised) and same date of birth.
export function childKey(firstName: string, dateOfBirth: Date | string): string {
  const d = new Date(dateOfBirth);
  return `${normaliseSurname(firstName)}|${d.toISOString().slice(0, 10)}`;
}

// Gift codes: short, readable aloud, no look-alike characters (0/O, 1/I/L).
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function makeGiftCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) out += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return `${church.codes.giftPrefix}-${out.slice(0, 3)}-${out.slice(3)}`;
}

export function normaliseGiftCode(value: string): string {
  const raw = value.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(new RegExp(`^${church.codes.giftPrefix}`), '');
  return raw.length === 6 ? `${church.codes.giftPrefix}-${raw.slice(0, 3)}-${raw.slice(3)}` : value.toUpperCase().trim();
}
