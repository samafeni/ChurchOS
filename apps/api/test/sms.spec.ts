import { SmsService } from '../src/modules/mail/sms.service';

describe('text messages', () => {
  const prisma: any = { smsLog: { create: jest.fn(async () => ({ id: 'l' })), update: jest.fn() } };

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

  it('are kept short', () => {
    expect(SmsService.fit('x'.repeat(500)).length).toBe(298);
  });
});
