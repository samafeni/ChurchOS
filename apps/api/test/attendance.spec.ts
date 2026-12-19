import 'reflect-metadata';
import { AttendanceService } from '../src/modules/attendance/attendance.service';
import { ReportsService } from '../src/modules/reports/reports.service';

describe('attendance', () => {
  const prisma: any = {
    parishSettings: { findFirstOrThrow: jest.fn(async () => ({ parishId: 'p1' })) },
    attendanceRecord: { upsert: jest.fn(async ({ create }: any) => ({ id: 'a1', ...create })) },
    auditLog: { create: jest.fn(async () => ({})) },
  };
  const svc = new AttendanceService(prisma);

  it('adds men, women, teens and children into the total and keeps one record per meeting', async () => {
    const r = await svc.save({ date: '2026-12-13', service: '2nd service', men: 17, women: 38, teens: 9, children: 51, newComers: 2 }, 'usher');
    expect(r.total).toBe(115);
    const call = prisma.attendanceRecord.upsert.mock.calls[0][0];
    expect(call.where.parishId_date_service).toMatchObject({ parishId: 'p1', service: '2nd service' });
    expect(call.update.total).toBe(115);
    expect(prisma.auditLog.create).toHaveBeenCalled();
  });

  it('refuses a future date', async () => {
    await expect(svc.save({ date: '2099-01-01', service: '1st service', men: 1, women: 1, teens: 0, children: 0 }, 'usher')).rejects.toThrow('future');
  });
});

describe('attendance report', () => {
  const rec = (date: string, service: string, total: number) => ({ date: new Date(`${date}T00:00:00Z`), service, total, men: total / 2, women: total / 2, teens: 0, children: 0, newComers: 1, newConverts: null });
  const prisma: any = {
    attendanceRecord: {
      findMany: jest.fn(async () => [rec('2026-11-29', '2nd service', 100), rec('2026-12-06', '1st service', 20), rec('2026-12-06', '2nd service', 110)]),
    },
  };
  const reports = new ReportsService(prisma);

  it('adds both services on the same day together', async () => {
    const r = await reports.attendance();
    expect(r.latest).toMatchObject({ date: '2026-12-06', total: 130 });
    expect(r.average4).toBe(115);
    expect(r.highest).toEqual({ date: '2026-12-06', total: 130 });
    expect(r.monthly[0]).toMatchObject({ month: '2026-12', meetings: 1, average: 130 });
    expect(r.newComers12).toBe(3);
  });
});
