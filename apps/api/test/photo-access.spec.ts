import { PhotoAccessInterceptor } from '../src/common/interceptors/photo-access.interceptor';

describe('profile photo privacy', () => {
  const photos = { readUrl: async (v: string) => `https://blob/${v.slice(6)}?sig` } as any;
  // Viewer v1 is in a group with p2; p3 is a stranger.
  const prisma = {
    person: { findUnique: async () => ({ familyId: null }), findMany: async () => [] },
    teamMembership: {
      findMany: async ({ where }: any) => (where.personId ? [{ teamId: 't1' }] : [{ personId: 'v1' }, { personId: 'p2' }]),
    },
    teamOverseer: { findMany: async () => [] },
  } as any;
  const i = new PhotoAccessInterceptor(prisma, photos);
  const body = () => ({
    me: { id: 'v1', photoUrl: 'photo:v1/a.jpg' },
    members: [
      { id: 'p2', photoUrl: 'photo:p2/b.jpg' },
      { id: 'p3', photoUrl: 'photo:p3/c.jpg' },
      { firstName: 'x', photoUrl: 'photo:zz/d.jpg' },
    ],
  });

  it('shows own and group-mates photos, hides strangers', async () => {
    const out: any = await i.apply(body(), { id: 'v1', superAdmin: false });
    expect(out.me.photoUrl).toBe('https://blob/v1/a.jpg?sig');
    expect(out.members[0].photoUrl).toBe('https://blob/p2/b.jpg?sig');
    expect(out.members[1].photoUrl).toBeNull();
    expect(out.members[2].photoUrl).toBeNull();
  });

  it('shows nothing to the public, everything to a Super Admin', async () => {
    const pub: any = await i.apply(body(), null);
    expect([pub.me.photoUrl, pub.members[0].photoUrl]).toEqual([null, null]);
    const sa: any = await i.apply(body(), { id: 'sa', superAdmin: true });
    expect(sa.members[1].photoUrl).toBe('https://blob/p3/c.jpg?sig');
  });
});
