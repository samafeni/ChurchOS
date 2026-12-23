import { CommunityRemindersService, parseAdmins, wantsReminders } from '../src/modules/daily/community-reminders.service';
import { londonParts, reminderDue } from '../src/modules/daily/daily-jobs.service';

const SUNDAY_SID = 'HX' + 's'.repeat(32).replace(/s/g, 'a');
const MIDWEEK_SID = 'HX' + 'b'.repeat(32);
const POST_SID = 'HX' + 'c'.repeat(32);

function config(over: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    frontendUrl: 'https://rccgcarlisle.org',
    churchTeamsLink: 'https://teams.microsoft.com/l/meetup-join/x',
    whatsappCommunityAdmins: 'Samuel:07700 900010, Pastor Sam:+447700900011, bad:123',
    twilio: { waSundaySid: SUNDAY_SID, waMidweekSid: MIDWEEK_SID, waCommunityPostSid: POST_SID },
    ...over,
  };
  return { get: (k: string) => values[k] };
}

function prismaWith(people: unknown[], chats: unknown[], stopped: unknown[] = []) {
  return {
    person: { findMany: jest.fn(async () => people) },
    waConversation: { findMany: jest.fn().mockResolvedValueOnce(chats).mockResolvedValueOnce(stopped) },
    communityPost: { create: jest.fn(async () => ({})), findFirst: jest.fn(), deleteMany: jest.fn() },
  };
}

describe('WhatsApp service reminders', () => {
  it('runs on Saturday evening and Wednesday afternoon only (UK time)', () => {
    expect(reminderDue(londonParts(new Date('2026-12-26T17:30:00Z')))).toBe('sunday'); // Sat 5:30pm
    expect(reminderDue(londonParts(new Date('2026-12-26T21:00:00Z')))).toBeNull(); // too late
    expect(reminderDue(londonParts(new Date('2026-12-23T15:10:00Z')))).toBe('midweek'); // Wed 3:10pm
    expect(reminderDue(londonParts(new Date('2027-07-07T14:30:00Z')))).toBe('midweek'); // 3:30pm BST
    expect(reminderDue(londonParts(new Date('2026-12-24T16:00:00Z')))).toBeNull(); // Thursday
  });

  it('reads the community admins and skips bad numbers', () => {
    expect(parseAdmins('Samuel:07700 900010, Pastor Sam:+447700900011, bad:123')).toEqual([
      { name: 'Samuel', phone: '+447700900010' },
      { name: 'Pastor Sam', phone: '+447700900011' },
    ]);
    expect(parseAdmins(undefined)).toEqual([]);
  });

  it('sends to everyone who has not unticked it, once per phone, mobiles only, never after STOP', async () => {
    const prisma = prismaWith(
      [
        { phone: '07700900001', firstName: 'Ada', notificationPreferences: { SERVICE_REMINDERS: ['WHATSAPP'] } },
        { phone: '07700900002', firstName: 'Ben', notificationPreferences: { SERVICE_REMINDERS: [] } }, // unticked it
        { phone: '01228 900001', firstName: 'Lan', notificationPreferences: null }, // landline: no WhatsApp
        { phone: '07700900003', firstName: 'Cy', notificationPreferences: { SERVICE_REMINDERS: ['WHATSAPP'] } }, // said STOP
      ],
      [
        { phone: '+447700900001', contactName: 'Ada O', profileName: null, person: null }, // same as Ada
        { phone: '+447700900004', contactName: null, profileName: 'Dee Visitor', person: null },
      ],
      [{ phone: '+447700900003' }],
    );
    const svc = new CommunityRemindersService(prisma as any, config() as any, {} as any, {} as any);
    expect(await svc.recipients()).toEqual([
      { phone: '+447700900001', firstName: 'Ada' },
      { phone: '+447700900004', firstName: 'Dee' },
    ]);
    // On by default for everyone, existing and new.
    expect(wantsReminders(null)).toBe(true);
    expect(wantsReminders({ SHARE_CELEBRATIONS: ['ON'] })).toBe(true);
  });

  it('sends the midweek template with the Teams link, and the ready-made post to each admin', async () => {
    const prisma = prismaWith([{ phone: '07700900001', firstName: 'Ada', notificationPreferences: { SERVICE_REMINDERS: ['WHATSAPP'] } }], []);
    const whatsapp = { isConfigured: true, sendTemplate: jest.fn(async () => true) };
    const notifications = { communityReminderMessage: jest.fn(async () => 'Midweek tonight') };
    const svc = new CommunityRemindersService(prisma as any, config() as any, whatsapp as any, notifications as any);

    expect(await svc.sendReminders('midweek')).toEqual({ members: 1, admins: 2 });
    expect(whatsapp.sendTemplate).toHaveBeenCalledWith('+447700900001', MIDWEEK_SID, { '1': 'Ada', '2': 'https://teams.microsoft.com/l/meetup-join/x' });
    const post = (prisma.communityPost.create.mock.calls[0] as any)[0].data;
    expect(post).toMatchObject({ kind: 'midweek', body: 'Midweek tonight' });
    expect(post.id).toMatch(/^[A-Za-z0-9_-]{16}$/);
    expect(whatsapp.sendTemplate).toHaveBeenCalledWith('+447700900010', POST_SID, {
      '1': 'Samuel',
      '2': "tonight's Midweek Service",
      '3': `https://rccgcarlisle.org/api/community-posts/${post.id}`,
    });
  });

  it('sends nothing until the templates are approved and configured', async () => {
    const prisma = prismaWith([{ phone: '07700900001', firstName: 'Ada', notificationPreferences: { SERVICE_REMINDERS: ['WHATSAPP'] } }], []);
    const whatsapp = { isConfigured: true, sendTemplate: jest.fn(async () => true) };
    const notifications = { communityReminderMessage: jest.fn(async () => 'Sunday') };
    const svc = new CommunityRemindersService(prisma as any, config({ twilio: {} }) as any, whatsapp as any, notifications as any);
    expect(await svc.sendReminders('sunday')).toEqual({ members: 0, admins: 0 });
    expect(whatsapp.sendTemplate).not.toHaveBeenCalled();
    expect(prisma.communityPost.create).not.toHaveBeenCalled();
  });

  it('opens only real, recent posts', async () => {
    const prisma = prismaWith([], []);
    prisma.communityPost.findFirst.mockResolvedValueOnce({ body: 'Hello church' } as never);
    const svc = new CommunityRemindersService(prisma as any, config() as any, {} as any, {} as any);
    expect(await svc.findPost('../../etc/passwd')).toBeNull();
    expect(await svc.findPost('abcdefghijklmnop')).toBe('Hello church');
  });
});
