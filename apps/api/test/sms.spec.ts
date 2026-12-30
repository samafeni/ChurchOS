import { SmsService } from '../src/modules/mail/sms.service';
import { carlisleOnly, limelightOnly } from './church-only';

describe('text messages', () => {
  const prisma: any = { smsLog: { create: jest.fn(async () => ({ id: 'l' })), update: jest.fn(), findFirst: jest.fn(async () => null) } };

  it('are skipped quietly until Twilio is set up', async () => {
    const svc = new SmsService({ get: () => ({}) } as any, prisma);
    expect(svc.isConfigured).toBe(false);
    expect(await svc.send({ to: '07700900123', body: 'hi', templateKey: 't' })).toBe(false);
    expect(prisma.smsLog.create).not.toHaveBeenCalled();
  });

  it('go to Twilio in +44 format once set up', async () => {
    const fetchMock = jest.fn(async () => ({ ok: true, status: 201 }));
    (global as any).fetch = fetchMock;
    const svc = new SmsService({ get: () => ({ accountSid: 'AC1', authToken: 'x', phoneNumber: 'RCCGCPC' }) } as any, prisma);
    expect(await svc.send({ to: '07700 900123', body: 'Hello', templateKey: 't' })).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as any[];
    expect(url).toContain('/Accounts/AC1/Messages.json');
    expect(String(init.body)).toContain('To=%2B447700900123');
    expect(prisma.smsLog.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'SENT' } }));
  });

  it('go to each phone once, even when several people share the number', async () => {
    const sent: any[] = [];
    const log: any[] = [];
    const p: any = { smsLog: {
      create: jest.fn(async (a: any) => { log.push({ ...a.data, createdAt: new Date() }); return { id: String(log.length) }; }),
      update: jest.fn(),
      findFirst: jest.fn(async (a: any) => log.find((l) => l.to === a.where.to && l.body === a.where.body) ?? null),
    } };
    (global as any).fetch = jest.fn(async (_u: string, init: any) => { sent.push(String(init.body)); return { ok: true, status: 201 }; });
    const svc = new SmsService({ get: () => ({ accountSid: 'AC1', authToken: 'x', phoneNumber: 'RCCGCPC' }) } as any, p);
    for (const personId of ['a', 'b', 'c']) await svc.send({ to: '07762 164220', body: 'Merry Christmas', templateKey: 't', personId });
    await svc.send({ to: '07700 900123', body: 'Merry Christmas', templateKey: 't', personId: 'd' });
    expect(sent).toHaveLength(2);
  });

  it('are kept short', () => {
    expect(SmsService.fit('x'.repeat(500)).length).toBe(298);
  });
});

describe('SMS sender name and stop line', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { SmsService: S } = require('../src/modules/mail/sms.service');
  it('uses the sender name when set, otherwise the number', () => {
    expect(S.sender({ senderId: 'RCCGCPC', phoneNumber: '+447723144860' })).toBe('RCCGCPC');
    expect(S.sender({ senderId: '', phoneNumber: '+447723144860' })).toBe('+447723144860');
    expect(S.sender({ senderId: 'TOO-LONG-NAME-HERE', phoneNumber: '+447723144860' })).toBe('+447723144860');
    expect(S.sender({})).toBeNull();
  });
  carlisleOnly('ends notices with how to stop, within 300 characters', () => {
    const t = S.withStop('x'.repeat(400));
    expect(t.length).toBeLessThanOrEqual(300);
    expect(t.endsWith('Stop texts: rccgcarlisle.org/portal/settings')).toBe(true);
  });

  limelightOnly('ends Limelight notices with how to stop, within 300 characters', () => {
    const t = S.withStop('x'.repeat(400));
    expect(t.length).toBeLessThanOrEqual(300);
    expect(t.endsWith('Stop texts: rccgtlcmanchester.org/portal/settings')).toBe(true);
  });
});
