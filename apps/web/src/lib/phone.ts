// Same rule as the API (apps/api/src/common/validation/phone.ts): UK numbers
// starting 01, 02, 03 or 07 (or +44), or an overseas number starting with +.
export function isValidPhone(raw: FormDataEntryValue | string | null | undefined): boolean {
  if (typeof raw !== 'string') return false;
  let d = raw.trim().replace(/[\s().-]/g, '');
  if (d.startsWith('00')) d = `+${d.slice(2)}`;
  return /^0[1237]\d{8,9}$/.test(d) || /^\+440?[1237]\d{8,9}$/.test(d) || /^\+(?!44)[1-9]\d{7,14}$/.test(d);
}

export const PHONE_ERROR = 'Please enter a valid phone number, for example 07700 900123.';
export const PHONE_HINT = 'So we can follow up with you.';
