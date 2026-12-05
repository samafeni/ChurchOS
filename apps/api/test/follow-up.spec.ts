import 'reflect-metadata';
import { FollowUpService, NUDGE_DAYS } from '../src/modules/followup/follow-up.service';

const DAY = 86_400_000;
const notifications: any = { link: (p: string) => `https://site${p}` };
const svc = new FollowUpService({} as any, notifications);
const courses = new Map([
  ['FOUNDATION_CLASS', 'fc'],
  ['BAPTISM', 'bc'],
]);
// A Wednesday and a Saturday (UK).
const WED = new Date('2026-12-09T10:00:00Z');
const SAT = new Date('2026-12-12T10:00:00Z');

function person(over: Partial<any> = {}): any {
  return {
    id: 'p',
    firstName: 'Ada',
    email: 'ada@example.com',
    phone: null,
    createdAt: new Date(WED.getTime() - 10 * DAY),
    isBaptised: false,
    lifecycleStage: 'MEMBER',
    notificationPreferences: null,
    enrollments: [],
    baptismRecord: null,
    followUps: [],
    ...over,
  };
}

describe('automatic follow-up', () => {
  it('invites a new member to Foundation Class 10 days after joining, with a link to the course', () => {
    const plan = svc.planFor(person(), WED, courses, 'Sundays');
    expect(plan?.key).toBe('growth.FOUNDATION_CLASS.1');
    expect(plan?.text.body).toContain('https://site/portal/training/fc');
  });

  it('does not send the same step twice', () => {
    const plan = svc.planFor(person({ followUps: [{ key: 'growth.FOUNDATION_CLASS.1', sentAt: WED }] }), WED, courses, 'Sundays');
    expect(plan).toBeNull();
  });

  it('never sends old missed steps late (someone who joined long ago)', () => {
    const plan = svc.planFor(person({ createdAt: new Date(WED.getTime() - 400 * DAY) }), WED, courses, 'Sundays');
    expect(plan).toBeNull();
  });

  it('after Foundation Class, invites to Baptism Class', () => {
    const done = new Date(WED.getTime() - NUDGE_DAYS.BAPTISM[0] * DAY);
    const plan = svc.planFor(person({ enrollments: [{ completedAt: done, lastActivityAt: done, course: { certificateType: 'FOUNDATION_CLASS' } }] }), WED, courses, 'Sundays');
    expect(plan?.key).toBe('growth.BAPTISM.1');
    expect(plan?.text.body).toContain('Well done on completing Foundation Class');
  });

  it('skips Baptism for someone already baptised and moves to Workers in Training (no course yet: reply to the pastors)', () => {
    const done = new Date(WED.getTime() - NUDGE_DAYS.WORKERS_IN_TRAINING[0] * DAY);
    const plan = svc.planFor(person({ isBaptised: true, enrollments: [{ completedAt: done, lastActivityAt: done, course: { certificateType: 'FOUNDATION_CLASS' } }] }), WED, courses, 'Sundays');
    expect(plan?.key).toBe('growth.WORKERS_IN_TRAINING.1');
    expect(plan?.text.body).toContain('Reply to this message');
  });

  it('nudges someone who stopped part-way through a course', () => {
    const idle = new Date(WED.getTime() - 20 * DAY);
    const plan = svc.planFor(person({ enrollments: [{ completedAt: null, lastActivityAt: idle, course: { certificateType: 'FOUNDATION_CLASS' } }] }), WED, courses, 'Sundays');
    expect(plan?.key).toBe('growth.FOUNDATION_CLASS.resume.1');
  });

  it('sends new members a caring message on Saturdays in their first 12 weeks', () => {
    const plan = svc.planFor(person({ createdAt: new Date(SAT.getTime() - 4 * DAY) }), SAT, courses, 'Sundays');
    expect(plan?.key).toBe('welcome.week.1');
    expect(plan?.text.sms).toContain('{{firstName}}');
    expect(svc.planFor(person({ createdAt: new Date(SAT.getTime() - 4 * DAY) }), WED, courses, 'Sundays')).toBeNull();
    expect(svc.planFor(person({ createdAt: new Date(SAT.getTime() - 120 * DAY) }), SAT, courses, 'Sundays')).toBeNull();
  });

  it('leaves workers and leaders alone', () => {
    expect(svc.nextStep(person({ lifecycleStage: 'WORKER' }))).toBeNull();
  });
});
