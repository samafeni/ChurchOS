import { CommunicationsService, waTemplateText } from '../src/modules/communications/communications.service';

const SID = 'HX' + 'a'.repeat(32);
const people = [
  { id: 'p1', firstName: 'Grace', lastName: 'B', email: 'g@x', phone: '07700 900001', notificationPreferences: null },
  { id: 'p2', firstName: 'John', lastName: 'C', email: 'j@x', phone: '01228 500000', notificationPreferences: null }, // landline
  { id: 'p3', firstName: 'Ada', lastName: 'O', email: 'a@x', phone: '+447700900003', notificationPreferences: { SERVICE_REMINDERS: [] } }, // switched off
  { id: 'p4', firstName: 'Tom', lastName: 'D', email: 't@x', phone: '+447700900004', notificationPreferences: null }, // replied STOP
  { id: 'p5', firstName: 'Mary', lastName: 'B', email: 'm@x', phone: '+447700900001', notificationPreferences: null }, // same phone as Grace
];

function make(configured = true) {
  const created: any[] = [];
  const sent: any[] = [];
  const prisma: any = {
    waConversation: { findMany: jest.fn(async () => [{ phone: '+447700900004' }]) },
    communicationBroadcast: { create: jest.fn(async (a: any) => { created.push(a.data); return { id: 'b1', ...a.data }; }), update: jest.fn() },
    communicationBroadcastRecipient: { findMany: jest.fn(async () => []), update: jest.fn(), count: jest.fn(async () => 0) },
  };
  const whatsapp: any = { isConfigured: configured, sendTemplate: jest.fn(async (...a: any[]) => { sent.push(a); return true; }) };
  const config: any = { get: (k: string) => (k === 'twilio.waAnnouncementSid' ? SID : undefined) };
  const svc = new CommunicationsService(prisma, { findLeanForBroadcast: jest.fn(async () => people) } as any, {} as any, { notifyPortal: jest.fn() } as any, { isConfigured: false } as any, whatsapp, config);
  return { svc, created, sent, prisma, whatsapp };
}

describe('WhatsApp broadcasts', () => {
  it('is offered once WhatsApp and the template are set', () => {
    expect(make().svc.channels().whatsapp).toBe(true);
    expect(make(false).svc.channels().whatsapp).toBe(false);
  });

  it('goes to mobiles that have not opted out, once per phone', async () => {
    const { svc, created } = make();
    await svc.createBroadcast({ scope: 'EVERYONE', channel: 'WHATSAPP', subject: 'Crossover', body: 'Join us\n\nat 10pm' } as any);
    expect(created[0].channel).toBe('WHATSAPP');
    expect(created[0].recipients.create.map((r: any) => r.personId)).toEqual(['p1']);
  });

  it('flattens the message for the template', () => {
    expect(waTemplateText('Crossover', 'Join us\n\n  at   10pm')).toBe('Crossover: Join us · at 10pm');
  });

  it('sends the approved template with the name and message', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    const { svc, prisma, sent } = make();
    prisma.communicationBroadcastRecipient.findMany
      .mockResolvedValueOnce([{ id: 'r1', personId: 'p1', broadcastId: 'b1', broadcast: { channel: 'WHATSAPP', subject: 'Crossover', body: 'Join us\nat 10pm' } }])
      .mockResolvedValue([]);
    const run = svc.drainEmailQueue();
    await jest.runAllTimersAsync();
    await run;
    jest.useRealTimers();
    expect(sent[0]).toEqual(['+447700900001', SID, { '1': 'Grace', '2': 'Crossover: Join us · at 10pm' }]);
  });

  it('refuses when WhatsApp is not ready', async () => {
    await expect(make(false).svc.createBroadcast({ scope: 'EVERYONE', channel: 'WHATSAPP', body: 'x' } as any)).rejects.toThrow(/WhatsApp/);
  });
});
