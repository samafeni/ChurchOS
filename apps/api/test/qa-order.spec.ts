import { cleanParts, orderDate, orderText, timed } from '../src/modules/qa/qa-order';
import { QaOrderService } from '../src/modules/qa/qa-order.service';

const at = (iso: string) => new Date(iso);
// Sunday 3 January 2027, 10:00 UK time (GMT).
const SUNDAY = at('2027-01-03T10:00:00Z');

const parts = [
  { id: 'a', section: 'First Service', label: 'Welcome and Opening Prayer', minutes: 5, leaderName: 'Pst Christabel Afeni', leaderPersonId: 'p1' },
  { id: 'b', section: 'First Service', label: 'Worship', minutes: 10, leaderName: 'Worship Team', leaderTeamId: 't1' },
  { id: 'c', section: 'First Service', label: 'Sermon', minutes: 45, roleLabel: 'Pastor', leaderName: 'Samuel Afeni', leaderPersonId: 'p2' },
  { id: 'd', section: 'Second Service', label: 'Kingdom Prayer', minutes: 5, leaderName: 'Dr Ade Olagbegi', leaderPersonId: 'p3' },
  { id: 'e', section: 'Second Service', label: 'Testimony Time', minutes: 5, leaderName: 'Dr Ade Olagbegi', leaderPersonId: 'p3' },
];

describe('Order of service text', () => {
  it('times each part one after another from the start', () => {
    const t = timed(SUNDAY, parts);
    expect(t.map((p) => p.startsAt.toISOString().slice(11, 16))).toEqual(['10:00', '10:05', '10:15', '11:00', '11:05']);
    expect(orderDate(SUNDAY)).toBe('Sunday, 3rd Jan 2027');
    expect(orderDate(at('2027-01-21T10:00:00Z'))).toBe('Thursday, 21st Jan 2027');
    expect(orderDate(at('2027-01-12T10:00:00Z'))).toBe('Tuesday, 12th Jan 2027');
  });

  it('is laid out like the WhatsApp order of service, with headings, times and who leads', () => {
    const text = orderText({ church: 'RCCG Carlisle Prayer Chapel', name: 'Sunday service', startsAt: SUNDAY, coordinatorName: 'Pst Promise Uzoka', parts });
    expect(text).toContain('*Date: Sunday, 3rd Jan 2027*');
    expect(text).toContain('*First Service*\n*Time: 10:00 AM - 11:00 AM*');
    expect(text).toContain('*Second Service*\n*Time: 11:00 AM - 11:10 AM*');
    expect(text).toContain('*Welcome and Opening Prayer*\nTime: 10:00 AM - 10:05 AM (5 minutes)\nLeader: Pst Christabel Afeni');
    expect(text).toContain('*Worship*\nTime: 10:05 AM - 10:15 AM (10 minutes)\nLed by: Worship Team');
    expect(text).toContain('Pastor: Samuel Afeni');
    expect(text).toContain('*Programme Coordinator: Pst Promise Uzoka*');
    expect(text).not.toContain('your part');
  });

  it('marks only the person’s own parts', () => {
    const text = orderText({ church: 'C', name: 'S', startsAt: SUNDAY, parts }, (p) => p.leaderPersonId === 'p3');
    expect(text).toContain('➡️ *Kingdom Prayer* (your part)');
    expect(text).toContain('➡️ *Testimony Time* (your part)');
    expect(text).not.toContain('➡️ *Sermon*');
  });

  it('cleans what the editor sends and refuses bad lengths', () => {
    expect(cleanParts([{ label: '  Hymn ', minutes: '5', section: ' ', leaderName: 'Worship  Team' }, { label: '', minutes: 3 }])).toEqual([
      { id: undefined, section: null, label: 'Hymn', minutes: 5, roleLabel: null, leaderName: 'Worship Team', leaderPersonId: null, leaderTeamId: null },
    ]);
    expect(cleanParts([{ label: 'Sermon', minutes: 0 }])).toBeNull();
    expect(cleanParts('nope')).toBeNull();
  });

  it('writes each person a message about their own part first', () => {
    const m = QaOrderService.personalMessage({ name: 'Sunday service', startsAt: SUNDAY, coordinatorName: 'Pst Promise Uzoka', parts }, { partIds: new Set(['d', 'e']), coordinator: false }, 'https://x/o/1');
    expect(m.subject).toBe('Your part in Sunday service, Sunday, 3rd Jan 2027: Kingdom Prayer and 1 more');
    expect(m.body).toContain('Your part:\n➡️ Kingdom Prayer, 11:00 AM - 11:05 AM (5 min) · Second Service');
    expect(m.body).toContain('please let Pst Promise Uzoka know');
    expect(m.body).not.toContain('*');
    expect(m.whatsapp).toBe('Sunday service, Sunday, 3rd Jan 2027. Your part: Kingdom Prayer, 11:00 AM - 11:05 AM (5 min) · Second Service; Testimony Time, 11:05 AM - 11:10 AM (5 min) · Second Service. Full order of service: https://x/o/1');
  });
});

describe('Sending the order of service', () => {
  function make(waOn: boolean) {
    const sent: any[] = [];
    const wa: any[] = [];
    const service = { id: 's1', parishId: 'p', kind: 'SUNDAY', name: 'Sunday service', startsAt: SUNDAY, endsAt: at('2027-01-03T13:00:00Z'), coordinatorPersonId: 'p4', coordinatorName: 'Pst Promise Uzoka', orderTemplateId: null, manual: false };
    const segs = parts.map((p, n) => ({ id: p.id, serviceId: 's1', section: p.section, label: p.label, plannedMinutes: p.minutes, roleLabel: p.roleLabel ?? null, leaderName: p.leaderName, leaderPersonId: p.leaderPersonId ?? null, leaderTeamId: p.leaderTeamId ?? null, sortOrder: n, startedAt: null, startedById: null }));
    const person = (id: string, firstName: string, phone: string | null) => ({ id, email: `${id}@x.org`, firstName, lastName: 'A', phone, notificationPreferences: null });
    const prisma: any = {
      qaService: { findUnique: jest.fn(async () => service), update: jest.fn(async () => service) },
      qaSegment: { findMany: jest.fn(async () => segs) },
      teamMembership: { findMany: jest.fn(async () => [{ teamId: 't1', personId: 'w1' }, { teamId: 't1', personId: 'p1' }]) },
      person: { findMany: jest.fn(async (a: any) => a.where.id.in.map((id: string) => person(id, id.toUpperCase(), id === 'p3' ? '07700 900123' : null))) },
      waConversation: { findMany: jest.fn(async () => []) },
      auditLog: { create: jest.fn(async () => ({})) },
    };
    const qa: any = { isOfficer: jest.fn(async () => true), canManageChecklists: jest.fn(async () => true), site: 'https://rccgcarlisle.org' };
    const notifications: any = { deliverNow: jest.fn(async (to: any[], m: any) => { sent.push({ to: to[0].id, ...m }); return { email: 1, sms: 0, portal: 1 }; }) };
    const whatsapp: any = { isConfigured: waOn, sendTemplate: jest.fn(async (phone: string, sid: string, vars: any) => { wa.push({ phone, vars }); return true; }) };
    const config: any = { get: () => 'HX0123456789abcdef0123456789abcdef' };
    return { svc: new QaOrderService(prisma, qa, notifications, whatsapp, config), sent, wa };
  }

  it('sends once to each person, a department to all its members, and the coordinator', async () => {
    const { svc, sent, wa } = make(true);
    const r = await svc.send({ sub: 'admin', roles: ['SUPER_ADMIN'] as any }, 's1');
    expect(sent.map((s) => s.to).sort()).toEqual(['p1', 'p2', 'p3', 'p4', 'w1']);
    expect(r).toMatchObject({ people: 5, email: 5, portal: 5, whatsapp: 1, whatsappOn: true });
    // Pst Christabel leads the opening and is in the Worship Team: both parts are hers.
    const p1 = sent.find((s) => s.to === 'p1');
    expect(p1.subject).toContain('Welcome and Opening Prayer and 1 more');
    expect(sent.find((s) => s.to === 'p4').body).toContain("You're the programme coordinator");
    expect(wa).toEqual([{ phone: '+447700900123', vars: { '1': 'P3', '2': expect.stringContaining('Order of service: Sunday service, Sunday, 3rd Jan 2027. Your part: Kingdom Prayer') } }]);
  });

  it('skips WhatsApp until it is switched on', async () => {
    const { svc, wa } = make(false);
    const r = await svc.send({ sub: 'admin', roles: ['SUPER_ADMIN'] as any }, 's1');
    expect(wa).toEqual([]);
    expect(r.whatsappOn).toBe(false);
  });
});
