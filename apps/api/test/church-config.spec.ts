// One codebase, one church per deployment. With no CHURCH_ID the API is
// church 1 (Carlisle), exactly as before; with CHURCH_ID=limelight nothing
// about Carlisle may reach that church's members.

const CARLISLE = /carlisle|botcherby|CA1 2UE|afeni|pastor sam\b|RCCG[- ]CPC|\bCPC-|1217433/i;

function asChurch<T>(id: string | undefined, load: () => T): T {
  const before = { a: process.env.CHURCH_ID, b: process.env.NEXT_PUBLIC_CHURCH_ID };
  if (id) process.env.CHURCH_ID = id;
  else delete process.env.CHURCH_ID;
  delete process.env.NEXT_PUBLIC_CHURCH_ID;
  let out!: T;
  jest.isolateModules(() => {
    out = load();
  });
  if (before.a === undefined) delete process.env.CHURCH_ID;
  else process.env.CHURCH_ID = before.a;
  if (before.b !== undefined) process.env.NEXT_PUBLIC_CHURCH_ID = before.b;
  return out;
}

describe('church config', () => {
  it('is Carlisle when nothing is set, with nothing left to fill in', () => {
    const cfg = asChurch(undefined, () => require('@churchos/church-config'));
    expect(cfg.church.id).toBe('carlisle');
    expect(cfg.church.name).toBe('RCCG Carlisle Prayer Chapel');
    expect(cfg.missingValues(cfg.church)).toEqual([]);
  });

  it('refuses an unknown church instead of quietly using another', () => {
    const cfg = require('@churchos/church-config');
    expect(() => cfg.getChurch('nowhere')).toThrow(/Unknown church/);
  });

  it('lists what Limelight still has to send before launch', () => {
    const cfg = require('@churchos/church-config');
    expect(cfg.missingValues(cfg.getChurch('limelight'))).toEqual(expect.arrayContaining(['bank.accountNumber', 'bank.sortCode']));
  });

  it('gives Limelight its own codes', () => {
    const fm = asChurch('limelight', () => require('../src/modules/families/family-match'));
    expect(fm.makeGiftCode()).toMatch(/^TLC-[A-HJ-NP-Z2-9]{3}-[A-HJ-NP-Z2-9]{3}$/);
    expect(fm.normaliseGiftCode('tlc abc 234')).toBe('TLC-ABC-234');
    // A Carlisle code typed at Limelight is never turned into a Limelight one.
    expect(fm.normaliseGiftCode('CPC-ABC-234')).not.toMatch(/^TLC-/);
  });

  it('numbers Limelight members RCCG-TLC-…', async () => {
    const mn = asChurch('limelight', () => require('../src/common/member-number'));
    const people = [{ id: 'a', parishId: 'p', memberNumber: null as string | null, email: 'a@x.org' }];
    let next = 20;
    const db: any = {
      person: {
        findUnique: async ({ where }: any) => people.find((p) => p.id === where.id) ?? null,
        findFirst: async ({ where }: any) => people.find((p) => p.memberNumber === where.memberNumber) ?? null,
        updateMany: async ({ where, data }: any) => {
          const p = people.find((x) => x.id === where.id && x.memberNumber === null);
          if (p) p.memberNumber = data.memberNumber;
          return { count: p ? 1 : 0 };
        },
      },
      numberSequence: { upsert: async () => ({ nextValue: ++next }) },
    };
    expect(await mn.assignMemberNumber(db, 'a')).toBe('RCCG-TLC-0020');
  });

  it('keeps Carlisle out of every Limelight email, follow-up and assistant fact', () => {
    const texts = asChurch('limelight', () => {
      const emails = require('../src/modules/notifications/email-defaults');
      const follow = require('../src/modules/followup/follow-up-messages');
      const { churchKnowledge } = require('../src/modules/assistant/knowledge');
      const { renderEmailHtml } = require('../src/modules/mail/email-html');
      return [
        JSON.stringify(emails),
        JSON.stringify(Array.from({ length: 12 }, (_, i) => follow.weeklyMessage(i + 1, '9am'))),
        JSON.stringify([follow.growthResume('BAPTISM', 'l'), follow.prayerCheckIn('Health', 'l'), follow.testimonyInvite(0, 'l')]),
        churchKnowledge('https://rccgtlcmanchester.org'),
        renderEmailHtml('Hello', 'Hi Ann', 'https://rccgtlcmanchester.org'),
      ];
    });
    for (const t of texts) {
      expect(t).not.toMatch(CARLISLE);
      expect(t).toMatch(/Limelight|TLC|Muyiwa|Midland Street/);
    }
  });

  it('credits Limelight sermons to its own pastor', () => {
    const yt = asChurch('limelight', () => require('../src/modules/sermons/youtube/youtube-title'));
    expect(yt.speakerFor('Sunday Service | Pastor Muyiwa Oyewo')).toBe('Pastor Muyiwa Oyewo');
    expect(yt.speakerFor('Sunday Service | Pastor Samuel Afeni')).toBeNull();
  });

  it('only treats Limelight addresses as church accounts there', () => {
    const roles = asChurch('limelight', () => {
      delete process.env.ADMIN_EMAIL_DOMAIN;
      return require('../src/common/auth/staff-roles');
    });
    expect(roles.isChurchEmail('pastorate@rccgtlcmanchester.org')).toBe(true);
    expect(roles.isChurchEmail('samuel.ejeh@rccgcarlisle.org')).toBe(false);
  });
});
