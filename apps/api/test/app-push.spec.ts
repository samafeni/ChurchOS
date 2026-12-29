import { NotificationsService } from '../src/modules/notifications/notifications.service';
import { PushService } from '../src/modules/notifications/push.service';

describe('Church app push alerts', () => {
  it('sends a phone alert with every portal notification, opening our link', async () => {
    const prisma: any = { notification: { createMany: jest.fn() } };
    const push: any = { send: jest.fn(async () => 1) };
    const config: any = { get: (k: string) => (k === 'frontendUrl' ? 'https://rccgcarlisle.org' : undefined) };
    const svc = new NotificationsService(prisma, {} as any, config, {} as any, push);
    await svc.notifyPortal(['p1'], 'ANNOUNCEMENT' as any, 'Readiness check due 09:40: Ushers', 'The Ushers checklist is due by 09:40.\n\nFill it in here: https://rccgcarlisle.org/portal/qa/check/s1/c1?round=0');
    expect(push.send).toHaveBeenCalledWith(['p1'], { title: 'Readiness check due 09:40: Ushers', body: 'The Ushers checklist is due by 09:40. Fill it in here:', url: '/portal/qa/check/s1/c1?round=0' });
  });

  it('keeps a device, and refuses rubbish', async () => {
    const prisma: any = { pushSubscription: { upsert: jest.fn() } };
    const svc = new PushService(prisma, { get: () => undefined } as any);
    await svc.subscribe('p1', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'k', auth: 'a' } }, 'iPhone');
    expect(prisma.pushSubscription.upsert).toHaveBeenCalled();
    await expect(svc.subscribe('p1', { endpoint: 'http://evil', keys: { p256dh: 'k', auth: 'a' } })).rejects.toThrow();
  });

  it('makes its keys once', async () => {
    const store: any = {};
    const prisma: any = { pushKeys: { findUnique: jest.fn(async () => store.row ?? null), upsert: jest.fn(async (a: any) => (store.row = a.create)) } };
    const svc = new PushService(prisma, { get: () => undefined } as any);
    const k1 = await svc.publicKey();
    expect(k1).toMatch(/^[A-Za-z0-9_-]{80,}$/);
    expect(await new PushService(prisma, { get: () => undefined } as any).publicKey()).toBe(k1);
  });
});
