import { decodePhoto, jpegSize } from '../src/modules/people/photo-storage.service';

// A tiny but real JPEG header: SOI, APP0 (JFIF), SOF0 with height/width.
function fakeJpeg(width: number, height: number, padTo = 0): Buffer {
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]);
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  const base = Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.from([0xff, 0xd9])]);
  return padTo > base.length ? Buffer.concat([base, Buffer.alloc(padTo - base.length)]) : base;
}
const url = (b: Buffer, type = 'image/jpeg') => `data:${type};base64,${b.toString('base64')}`;

describe('profile photo checks', () => {
  it('reads the size of a JPEG', () => {
    expect(jpegSize(fakeJpeg(320, 320))).toEqual({ width: 320, height: 320 });
    expect(jpegSize(Buffer.from('not a jpeg at all'))).toBeNull();
  });

  it('accepts a 320x320 JPEG', () => {
    expect(decodePhoto(url(fakeJpeg(320, 320))).length).toBeGreaterThan(0);
  });

  it('refuses PNGs, fakes, huge pictures and big files', () => {
    expect(() => decodePhoto(url(fakeJpeg(320, 320), 'image/png'))).toThrow('as a JPEG');
    expect(() => decodePhoto(url(Buffer.from([0xff, 0xd8, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09])))).toThrow('not a photo we can use');
    expect(() => decodePhoto(url(fakeJpeg(2000, 1500)))).toThrow('not a photo we can use');
    expect(() => decodePhoto(url(fakeJpeg(320, 320, 81 * 1024)))).toThrow('too large');
    expect(() => decodePhoto('')).toThrow('choose a photo');
  });
});

import { PeopleService } from '../src/modules/people/people.service';

describe('profile photos are for adults', () => {
  const make = (person: any) => {
    const prisma: any = { person: { findUniqueOrThrow: jest.fn(async () => person), update: jest.fn() } };
    const photos: any = { save: jest.fn(async () => 'photo:x.jpg'), remove: jest.fn() };
    return { svc: new PeopleService(prisma, {} as any, {} as any, {} as any, photos), photos };
  };
  it('refuses a child flagged as a minor even with no date of birth', async () => {
    const { svc, photos } = make({ id: 'c', dateOfBirth: null, isMinor: true, photoUrl: null });
    await expect(svc.setMyPhoto('c', 'data:image/jpeg;base64,AA==')).rejects.toThrow('aged 18 and over');
    expect(photos.save).not.toHaveBeenCalled();
  });
  it('refuses someone whose date of birth says under 18', async () => {
    const dob = new Date(); dob.setFullYear(dob.getFullYear() - 16);
    const { svc } = make({ id: 't', dateOfBirth: dob, isMinor: false, photoUrl: null });
    await expect(svc.setMyPhoto('t', 'data:image/jpeg;base64,AA==')).rejects.toThrow('aged 18 and over');
  });
  it('lets an adult save a photo', async () => {
    const { svc, photos } = make({ id: 'a', dateOfBirth: new Date('1990-01-01'), isMinor: false, photoUrl: null });
    await expect(svc.setMyPhoto('a', 'data:image/jpeg;base64,AA==')).resolves.toEqual({ id: 'a', photoUrl: 'photo:x.jpg' });
    expect(photos.save).toHaveBeenCalled();
  });
});
