import { tidyAddress } from '../src/modules/people/address';

describe('addresses, UK and overseas', () => {
  it('a UK address needs a postcode', () => {
    expect(() => tidyAddress({ addressLine1: '7 George Street' }, true)).toThrow('postcode');
    expect(tidyAddress({ addressLine1: '7 George Street', postcode: 'ca7 9pn' }, true)).toMatchObject({
      postcode: 'CA7 9PN', country: null, address: '7 George Street, CA7 9PN', matchPostcode: 'CA7 9PN',
    });
  });

  it('an overseas address needs a town, and the postal code is optional', () => {
    expect(() => tidyAddress({ addressLine1: '12 Allen Avenue', country: 'NG' }, true)).toThrow('town');
    const a = tidyAddress({ addressLine1: '12 Allen Avenue', townCity: 'Ikeja, Lagos', country: 'ng' }, true);
    expect(a).toMatchObject({ country: 'NG', townCity: 'Ikeja, Lagos', postcode: null, address: '12 Allen Avenue, Ikeja, Lagos, Nigeria' });
    expect(a.matchPostcode).toBe('NGIkeja, Lagos');
  });
});
