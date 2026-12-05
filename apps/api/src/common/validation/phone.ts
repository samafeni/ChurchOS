import { registerDecorator, ValidationOptions } from 'class-validator';
import { Transform } from 'class-transformer';

// Phone numbers are how the church follows people up, so every form asks
// for one. UK numbers (07…, 01…, 02…, 03…, +44…) are stored as +44…;
// overseas numbers are accepted when they start with + and a country code.
export function normalisePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let digits = trimmed.replace(/[\s().-]/g, '');
  if (digits.startsWith('00')) digits = `+${digits.slice(2)}`;
  if (/^0[1237]\d{8,9}$/.test(digits)) return `+44${digits.slice(1)}`;
  if (/^\+44[1237]\d{8,9}$/.test(digits)) return digits;
  if (/^\+440[1237]\d{8,9}$/.test(digits)) return `+44${digits.slice(4)}`;
  if (/^\+(?!44)[1-9]\d{7,14}$/.test(digits)) return digits;
  return null;
}

export const PHONE_MESSAGE = 'Please enter a valid phone number, for example 07700 900123.';

// Use with @Transform(trimPhone) so a valid number is stored in one format.
export const toStoredPhone = ({ value }: { value: unknown }) => normalisePhone(value) ?? value;

export function IsPhone(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    Transform(toStoredPhone)(object, propertyName);
    registerDecorator({
      name: 'isPhone',
      target: object.constructor,
      propertyName,
      options: { message: PHONE_MESSAGE, ...options },
      validator: { validate: (value: unknown) => normalisePhone(value) !== null },
    });
  };
}
