import { normalisePhone } from '../src/common/validation/phone';

describe('phone numbers', () => {
  it.each([
    ['07700 900123', '+447700900123'],
    ['07700-900-123', '+447700900123'],
    ['+44 7700 900123', '+447700900123'],
    ['+44 (0)7700 900123', '+447700900123'],
    ['0044 7700 900123', '+447700900123'],
    ['01228 123456', '+441228123456'],
    ['+234 803 123 4567', '+2348031234567'],
  ])('accepts %s', (raw, stored) => expect(normalisePhone(raw)).toBe(stored));

  it.each(['', '   ', '12345', '07700', 'call me', '+44 1234', '08001234567'])('rejects %p', (raw) => expect(normalisePhone(raw)).toBeNull());
});
