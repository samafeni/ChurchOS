import 'reflect-metadata';
import { ROLES_KEY } from '../src/common/decorators/roles.decorator';
import { PASTORAL_ROLES, REPORT_ROLES } from '../src/common/auth/staff-roles';
import { PrayerController } from '../src/modules/prayer/prayer.controller';
import { AppointmentsController } from '../src/modules/appointments/appointments.controller';
import { TestimoniesController } from '../src/modules/testimonies/testimonies.controller';
import { FeedbackController } from '../src/modules/feedback/feedback.controller';
import { AssistantController } from '../src/modules/assistant/assistant.controller';
import { ReportsController } from '../src/modules/reports/reports.controller';
import { carlisleOnly, limelightOnly } from './church-only';

const LEADERS = ['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'];
const rolesOf = (ctrl: any, method?: string) => Reflect.getMetadata(ROLES_KEY, method ? ctrl.prototype[method] : ctrl);

// Every staff endpoint of the pastoral care areas, with the roles it allows.
function staffEndpoints(ctrl: any): [string, string[]][] {
  return Object.getOwnPropertyNames(ctrl.prototype)
    .filter((m) => m !== 'constructor')
    .map((m) => [m, rolesOf(ctrl, m)] as [string, string[] | undefined])
    .filter((x): x is [string, string[]] => Array.isArray(x[1]) && x[1].includes('SUPER_ADMIN'));
}
const PASTORAL = [PrayerController, AppointmentsController, TestimoniesController, FeedbackController, AssistantController];

describe('Pastoral care and reports access (church-config superAdminsOnly)', () => {
  limelightOnly('Limelight: pastoral care is for Super Admins only', () => {
    expect(PASTORAL_ROLES).toEqual(['SUPER_ADMIN']);
    for (const c of PASTORAL) {
      const eps = staffEndpoints(c);
      expect(eps.length).toBeGreaterThan(0);
      for (const [m, roles] of eps) expect([c.name, m, roles]).toEqual([c.name, m, ['SUPER_ADMIN']]);
    }
  });

  limelightOnly('Limelight: every report is for Super Admins only (giving also for Finance admins)', () => {
    expect(REPORT_ROLES).toEqual(['SUPER_ADMIN']);
    expect(rolesOf(ReportsController)).toEqual(['SUPER_ADMIN']);
    expect(rolesOf(ReportsController, 'giving')).toEqual(['FINANCE_ADMIN', 'SUPER_ADMIN']);
  });

  carlisleOnly('Carlisle: Admins and Ministers in Charge keep their access', () => {
    expect(PASTORAL_ROLES).toEqual(LEADERS);
    expect(REPORT_ROLES).toEqual(LEADERS);
    for (const c of PASTORAL) for (const [, roles] of staffEndpoints(c)) expect(roles).toEqual(LEADERS);
    expect(rolesOf(ReportsController)).toEqual(LEADERS);
  });
});
