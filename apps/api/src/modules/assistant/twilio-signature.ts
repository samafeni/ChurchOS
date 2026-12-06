import { createHmac, timingSafeEqual } from 'crypto';

// Twilio signs every webhook: HMAC-SHA1 over the full URL it called plus
// each POST field (sorted by name, name+value appended), keyed with the
// account's auth token, base64-encoded in X-Twilio-Signature.
// https://www.twilio.com/docs/usage/webhooks/webhooks-security
export function twilioSignature(authToken: string, url: string, params: Record<string, unknown>): string {
  const data = Object.keys(params)
    .sort()
    .reduce((acc, k) => acc + k + String(params[k] ?? ''), url);
  return createHmac('sha1', authToken).update(Buffer.from(data, 'utf-8')).digest('base64');
}

export function isValidTwilioSignature(authToken: string, url: string, params: Record<string, unknown>, signature: string | undefined): boolean {
  if (!authToken || !signature) return false;
  const expected = Buffer.from(twilioSignature(authToken, url, params));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
