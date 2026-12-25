import { decodePhoto, jpegSize, PhotosService } from '../src/modules/photos/photos.service';
import { PhotoAccessInterceptor } from '../src/modules/photos/photo-access.interceptor';

const config: any = { get: () => 'test-secret' };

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
    return { svc: new PhotosService(prisma, config), prisma };
  };

  it('saves an adult member’s photo under a new token each time (never a usable link)', async () => {
    const { svc, prisma } = make({ isMinor: false, dateOfBirth: new Date('1990-01-01') });
    const r = await svc.setMine('p1', dataUrl(jpeg()));
    expect(r.photoUrl).toMatch(/^photo:[A-Za-z0-9_-]{24}$/);
    expect(prisma.person.update.mock.calls[0][0].data.photoUrl).toBe(r.photoUrl);
    const again = await svc.setMine('p1', dataUrl(jpeg()));
    expect(again.photoUrl).not.toBe(r.photoUrl);
  });

  it('signed links work for up to two hours, and cannot be forged or changed', () => {
    const { svc } = make({});
    const now = Date.parse('2026-12-25T11:20:00Z');
    const url = svc.signedUrl('photo:abcdefghijklmnopqrstuvwx', now)!;
    const [, token, e, s] = /^\/api\/photos\/([\w-]{24})\.jpg\?e=(\d+)&s=([\w-]+)$/.exec(url)!;
    expect(Number(e)).toBe(Date.parse('2026-12-25T13:00:00Z'));
    expect(svc.checkLink(token, e, s, now)).toBe(true);
    expect(svc.checkLink(token, e, s, Date.parse('2026-12-25T13:01:00Z'))).toBe(false); // expired
    expect(svc.checkLink(token, String(Number(e) + 3_600_000), s, now)).toBe(false); // longer expiry: bad signature
    expect(svc.checkLink('zbcdefghijklmnopqrstuvwx', e, s, now)).toBe(false); // another photo
    expect(svc.signedUrl('https://example.com/x.jpg')).toBeNull();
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

describe('who may see a photo', () => {
  const photos: any = { signedUrl: (v: string) => `/signed/${v}` };
  const prisma: any = {
    person: { findUnique: jest.fn(async () => ({ familyId: 'f1' })), findMany: jest.fn(async () => [{ id: 'me' }, { id: 'spouse' }]) },
    teamMembership: {
      findMany: jest.fn(async ({ where }: any) => (where.personId ? [{ teamId: 't1' }] : [{ personId: 'me' }, { personId: 'groupmate' }])),
    },
    teamOverseer: { findMany: jest.fn(async ({ where }: any) => (where.personId ? [] : [{ personId: 'mic' }])) },
  };
  const body = () => ({
    me: { id: 'me', photoUrl: 'photo:a' },
    list: [
      { id: 'spouse', photoUrl: 'photo:b' },
      { id: 'groupmate', photoUrl: 'photo:c' },
      { id: 'mic', photoUrl: 'photo:d' },
      { id: 'stranger', photoUrl: 'photo:e' },
      { person: { firstName: 'No', lastName: 'Id', photoUrl: 'photo:f' } },
    ],
    speaker: { id: 'sp', photoUrl: 'https://cdn.example.com/speaker.jpg' },
  });

  it('a member sees themself, their household and group-mates only', async () => {
    const i = new PhotoAccessInterceptor(prisma, photos);
    const r: any = await i.apply(body(), { id: 'me', staff: false });
    expect(r.me.photoUrl).toBe('/signed/photo:a');
    expect(r.list.map((x: any) => (x.person ? x.person.photoUrl : x.photoUrl))).toEqual(['/signed/photo:b', '/signed/photo:c', '/signed/photo:d', null, null]);
    expect(r.speaker.photoUrl).toBe('https://cdn.example.com/speaker.jpg'); // public pictures untouched
  });

  it('church admins see all; the public sees none', async () => {
    const i = new PhotoAccessInterceptor(prisma, photos);
    const staff: any = await i.apply(body(), { id: 'admin', staff: true });
    expect(staff.list[3].photoUrl).toBe('/signed/photo:e');
    const pub: any = await i.apply(body(), null);
    expect(pub.me.photoUrl).toBeNull();
    expect(pub.list.every((x: any) => ((x.person ? x.person.photoUrl : x.photoUrl)) === null)).toBe(true);
  });
});
