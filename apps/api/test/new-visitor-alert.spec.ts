import { NotificationsService } from '../src/modules/notifications/notifications.service';

describe('new visitor alert', () => {
  const leaders = [{ id: 'a1', email: 'admin@x', firstName: 'Ada', lastName: 'Obi' }];
  const make = () => {
    const prisma: any = { person: { findMany: jest.fn(async () => leaders) } };
    const config: any = { get: (k: string) => (k === 'frontendUrl' ? 'https://church.example' : undefined) };
    const svc = new NotificationsService(prisma, {} as any, config, {} as any);
    const deliver = jest.spyOn(svc, 'deliver').mockImplementation(() => undefined);
    return { svc, prisma, deliver };
  };

  it('goes to Admins, Ministers in Charge and Super Admins (church email only)', async () => {
    const { svc, prisma } = make();
    await svc.leaders();
    const where = prisma.person.findMany.mock.calls[0][0].where;
    expect(where.OR[0]).toEqual({ roles: { some: { role: { in: ['ADMIN', 'MINISTER_IN_CHARGE'] } } } });
    expect(where.OR[1].roles).toEqual({ some: { role: 'SUPER_ADMIN' } });
    expect(where.OR[1].email.endsWith).toMatch(/^@/);
  });

  it('says who invited them and links to their record', async () => {
    const { svc, deliver } = make();
    await svc.alertNewVisitor({ id: 'v1', firstName: 'Joy', lastName: 'Ade', phone: '+447700900123', email: null, invitedBy: { firstName: 'Grace', lastName: 'Bello' }, householdSize: 3 });
    const [to, msg] = deliver.mock.calls[0] as any;
    expect(to).toEqual(leaders);
    expect(msg.subject).toBe('New visitor invited by Grace: Joy Ade');
    expect(msg.body).toContain('invited by Grace Bello');
    expect(msg.body).toContain('Phone: +447700900123');
    expect(msg.body).toContain('household of 3');
    expect(msg.body).toContain('/admin/people/v1');
    expect(msg.respectPreferences).toBe(false);
  });
});
