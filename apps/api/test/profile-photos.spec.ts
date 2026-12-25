import { decodePhoto, jpegSize, PhotosService } from '../src/modules/photos/photos.service';

// A minimal JPEG header: SOI, an APP0 segment, then SOF0 with 320×240.
function jpeg(width = 320, height = 240, pad = 0): Buffer {
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]);
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.alloc(pad), Buffer.from([0xff, 0xd9])]);
}
const dataUrl = (b: Buffer) => `data:image/jpeg;base64,${b.toString('base64')}`;

describe('profile photos', () => {
  it('reads the size of a JPEG and refuses anything else', () => {
    expect(jpegSize(jpeg(320, 240))).toEqual({ width: 320, height: 240 });
    expect(jpegSize(Buffer.from('GIF89a......'))).toBeNull();
    expect(() => decodePhoto('data:image/png;base64,AAAA')).toThrow('JPEG');
    expect(() => decodePhoto(dataUrl(Buffer.from('<svg onload=alert(1)>')))).toThrow('not a photo');
    expect(() => decodePhoto(dataUrl(jpeg(4000, 4000)))).toThrow('not a photo');
    expect(() => decodePhoto(dataUrl(jpeg(320, 320, 90 * 1024)))).toThrow('too large');
    expect(decodePhoto(dataUrl(jpeg())).length).toBeGreaterThan(20);
  });

  const make = (person: any) => {
    const prisma: any = {
      person: { findUnique: jest.fn(async () => person), update: jest.fn((a: any) => a) },
      personPhoto: { upsert: jest.fn((a: any) => a), deleteMany: jest.fn((a: any) => a), findUnique: jest.fn() },
      $transaction: jest.fn(async (ops: any[]) => ops),
    };
    return { svc: new PhotosService(prisma), prisma };
  };

  it('saves an adult member’s photo behind a new unguessable link', async () => {
    const { svc, prisma } = make({ isMinor: false, dateOfBirth: new Date('1990-01-01') });
    const r = await svc.setMine('p1', dataUrl(jpeg()));
    expect(r.photoUrl).toMatch(/^\/api\/photos\/[A-Za-z0-9_-]{24}\.jpg$/);
    expect(prisma.person.update.mock.calls[0][0].data.photoUrl).toBe(r.photoUrl);
    const again = await svc.setMine('p1', dataUrl(jpeg()));
    expect(again.photoUrl).not.toBe(r.photoUrl);
  });

  it('does not take photos of under-18s', async () => {
    await expect(make({ isMinor: true, dateOfBirth: null }).svc.setMine('k', dataUrl(jpeg()))).rejects.toThrow('18 and over');
    await expect(make({ isMinor: false, dateOfBirth: new Date('2012-05-01') }).svc.setMine('k', dataUrl(jpeg()))).rejects.toThrow('18 and over');
  });

  it('removes a photo, and only serves well-formed links', async () => {
    const { svc, prisma } = make({});
    await svc.remove('p1', 'admin1');
    expect(prisma.personPhoto.deleteMany).toHaveBeenCalledWith({ where: { personId: 'p1' } });
    expect(prisma.person.update.mock.calls[0][0].data).toEqual({ photoUrl: null });
    expect(await svc.find('../etc/passwd')).toBeNull();
    expect(prisma.personPhoto.findUnique).not.toHaveBeenCalled();
  });
});
