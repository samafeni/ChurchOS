import { Injectable, Logger } from '@nestjs/common';
import { CertificateType, LifecycleStage, NotificationType, PrayerStatus, Prisma, RoleName } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { STAFF_ROLES } from '../../common/auth/staff-roles';
import { FollowUpText, GrowthStep, growthInvite, growthResume, prayerCheckIn, testimonyInvite, weeklyMessage } from './follow-up-messages';

const DAY = 86_400_000;
const days = (ms: number) => Math.floor(ms / DAY);

// How long after joining (Foundation Class) or after finishing the previous
// step the invitations to the next step go out. Then it stops.
export const NUDGE_DAYS: Record<GrowthStep, number[]> = {
  FOUNDATION_CLASS: [10, 24, 45, 75, 105, 150],
  BAPTISM: [3, 17, 38, 70, 120],
  WORKERS_IN_TRAINING: [7, 28, 60, 110],
};
const GROWTH_PATH: GrowthStep[] = ['FOUNDATION_CLASS', 'BAPTISM', 'WORKERS_IN_TRAINING'];
// A step falls due on its day; if the job could not run that day it still
// goes out within the next week, but old missed steps are never sent late.
const CATCH_UP_DAYS = 7;
const WEEKLY_CARE_WEEKS = 12;
const SUNDAYS = 'Solemn Service 10am, Celebration Service 11am';
const RESUME_AFTER_IDLE_DAYS = 14;
const RESUME_GAP_DAYS = 21;
const RESUME_MAX = 3;
// Prayer: a check-in every 30 days until answered (six at most), then up to
// six invitations to share a testimony, until one is shared.
const CHECK_IN_EVERY_DAYS = 30;
const CHECK_IN_MAX = 6;
export const TESTIMONY_DAYS = [0, 7, 21, 45, 75, 105];

const STAGE_RANK: Record<LifecycleStage, number> = {
  VISITOR: 0,
  FIRST_TIMER: 1,
  MEMBER: 2,
  FOUNDATION_CLASS: 3,
  WORKERS_IN_TRAINING: 4,
  WORKER: 5,
  MINISTERS_IN_TRAINING: 6,
  MINISTER: 7,
  LEADER: 8,
};

interface Candidate {
  id: string;
  firstName: string;
  email: string;
  phone: string | null;
  createdAt: Date;
  joinedChurchAt: Date | null;
  isBaptised: boolean;
  lifecycleStage: LifecycleStage;
  notificationPreferences: Prisma.JsonValue;
  enrollments: { completedAt: Date | null; lastActivityAt: Date; course: { certificateType: CertificateType } }[];
  baptismRecord: { id: string } | null;
  followUps: { key: string; sentAt: Date }[];
}

export interface Planned {
  key: string;
  summary: string;
  text: FollowUpText;
}

// Keeps in touch with people automatically, so nobody is forgotten:
//  - new members: a short caring message every Saturday for their first
//    12 weeks;
//  - everyone: invitations up the growth path (Foundation Class, then
//    Baptism Class, then Workers in Training), with a few gentle reminders,
//    and a nudge if they stop part-way through a course;
//  - prayer requests: a monthly "how is it going?" until answered, then an
//    invitation to share a testimony until they do.
// Each message goes once (FollowUpLog), by email, portal and text as the
// person has chosen. Staff accounts are left out.
@Injectable()
export class FollowUpService {
  private readonly logger = new Logger(FollowUpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async run(now = new Date()): Promise<string> {
    const settings = await this.prisma.parishSettings.findFirst();
    if (settings && !settings.followUpEnabled) return 'Follow-up is paused in Settings.';
    const sundays = SUNDAYS;
    const growth = await this.runGrowth(now, sundays);
    const prayer = await this.runPrayer(now);
    return `${growth.sent} follow-up messages to ${growth.people} people; ${prayer.checkIns} prayer check-ins; ${prayer.testimonies} testimony invitations.`;
  }

  // ---- New members and the growth path --------------------------------

  private async runGrowth(now: Date, sundays: string) {
    const courses = await this.prisma.trainingCourse.findMany({
      where: { isPublished: true, certificateType: { in: GROWTH_PATH as CertificateType[] } },
      select: { id: true, certificateType: true },
    });
    const courseFor = new Map(courses.map((c) => [c.certificateType as string, c.id]));

    const people = (await this.prisma.person.findMany({
      where: {
        NOT: [{ email: { endsWith: '@deleted.invalid' } }],
        roles: { none: { role: { in: [...STAFF_ROLES] as RoleName[] } } },
        lifecycleStage: { notIn: ['WORKER', 'MINISTERS_IN_TRAINING', 'MINISTER', 'LEADER'] },
      },
      select: {
        id: true,
        firstName: true,
        email: true,
        phone: true,
        createdAt: true,
        joinedChurchAt: true,
        isBaptised: true,
        lifecycleStage: true,
        notificationPreferences: true,
        enrollments: { select: { completedAt: true, lastActivityAt: true, course: { select: { certificateType: true } } } },
        baptismRecord: { select: { id: true } },
        followUps: { select: { key: true, sentAt: true } },
      },
    })) as Candidate[];

    let sent = 0;
    let reached = 0;
    for (const p of people) {
      const plan = this.planFor(p, now, courseFor, sundays);
      if (!plan) continue;
      if (await this.send(p, plan, NotificationType.FOLLOW_UP)) {
        sent++;
        reached++;
      }
    }
    return { sent, people: reached };
  }

  // At most one message per person per day: a growth-path step if one is
  // due, otherwise the weekly care message (Saturdays).
  planFor(p: Candidate, now: Date, courseFor: Map<string, string>, sundays: string): Planned | null {
    const sent = new Set(p.followUps.map((f) => f.key));
    const step = this.nextStep(p);
    if (step) {
      const link = this.notifications.link(courseFor.has(step.step) ? `/portal/training/${courseFor.get(step.step)}` : '/portal/training');
      const enrolment = p.enrollments.find((e) => e.course.certificateType === step.step && !e.completedAt);
      if (enrolment) {
        const idle = days(now.getTime() - enrolment.lastActivityAt.getTime());
        const resumes = p.followUps.filter((f) => f.key.startsWith(`growth.${step.step}.resume.`));
        const last = resumes.reduce((m, f) => Math.max(m, f.sentAt.getTime()), 0);
        if (idle >= RESUME_AFTER_IDLE_DAYS && resumes.length < RESUME_MAX && (!last || days(now.getTime() - last) >= RESUME_GAP_DAYS)) {
          return { key: `growth.${step.step}.resume.${resumes.length + 1}`, summary: `Reminder to carry on with ${step.step}`, text: growthResume(step.step, link) };
        }
      } else {
        const schedule = NUDGE_DAYS[step.step];
        const since = days(now.getTime() - step.from.getTime());
        for (let i = schedule.length - 1; i >= 0; i--) {
          if (since >= schedule[i]) {
            const key = `growth.${step.step}.${i + 1}`;
            if (!sent.has(key) && since - schedule[i] <= CATCH_UP_DAYS) {
              return { key, summary: `Invitation to ${step.step} (${i + 1} of ${schedule.length})`, text: growthInvite(step.step, i + 1, link, courseFor.has(step.step)) };
            }
            break;
          }
        }
      }
    }

    // Weekly care: the Saturdays in someone's first 12 weeks.
    const londonDay = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short' }).format(now);
    // "New" is counted from when they started attending, if they told us.
    const age = days(now.getTime() - (p.joinedChurchAt ?? p.createdAt).getTime());
    if (londonDay === 'Sat' && age >= 2 && age < WEEKLY_CARE_WEEKS * 7 + 2 && STAGE_RANK[p.lifecycleStage] <= STAGE_RANK.FOUNDATION_CLASS) {
      const week = Math.min(WEEKLY_CARE_WEEKS, Math.floor((age - 2) / 7) + 1);
      const key = `welcome.week.${week}`;
      if (!sent.has(key)) return { key, summary: `Weekly care message, week ${week}`, text: weeklyMessage(week, sundays) };
    }
    return null;
  }

  // The first step on the growth path not yet done, and when the clock for
  // it started (joining, or finishing the step before).
  nextStep(p: Candidate): { step: GrowthStep; from: Date } | null {
    const completed = (t: GrowthStep) => p.enrollments.find((e) => e.course.certificateType === t && e.completedAt)?.completedAt ?? null;
    const rank = STAGE_RANK[p.lifecycleStage];
    let from = p.joinedChurchAt ?? p.createdAt;
    for (const step of GROWTH_PATH) {
      let doneAt: Date | null = completed(step);
      if (!doneAt && step === 'FOUNDATION_CLASS' && rank >= STAGE_RANK.WORKERS_IN_TRAINING) doneAt = from;
      if (!doneAt && step === 'BAPTISM' && (p.isBaptised || p.baptismRecord || rank >= STAGE_RANK.WORKER)) doneAt = from;
      if (!doneAt && step === 'WORKERS_IN_TRAINING' && rank >= STAGE_RANK.WORKER) doneAt = from;
      if (!doneAt) return { step, from };
      from = doneAt;
    }
    return null;
  }

  // ---- Prayer requests -------------------------------------------------

  private async runPrayer(now: Date) {
    let checkIns = 0;
    let testimonies = 0;

    const open = await this.prisma.prayerRequest.findMany({
      where: { status: { in: [PrayerStatus.RECEIVED, PrayerStatus.PRAYING] }, checkInCount: { lt: CHECK_IN_MAX } },
      include: { person: { select: { id: true, firstName: true, email: true, phone: true, notificationPreferences: true } } },
    });
    for (const r of open) {
      const since = days(now.getTime() - (r.lastCheckInAt ?? r.createdAt).getTime());
      if (since < CHECK_IN_EVERY_DAYS) continue;
      const token = r.updateToken ?? randomBytes(18).toString('base64url');
      const link = this.notifications.link(r.person ? '/portal/prayer' : `/prayer/update?token=${token}`);
      const ok = await this.sendPrayer(r, prayerCheckIn(r.category, link), `prayer.check-in.${r.checkInCount + 1}`);
      await this.prisma.prayerRequest.update({ where: { id: r.id }, data: { updateToken: token, lastCheckInAt: now, checkInCount: { increment: 1 } } });
      if (ok) checkIns++;
    }

    const answered = await this.prisma.prayerRequest.findMany({
      where: { status: PrayerStatus.ANSWERED, testimonyPromptCount: { lt: TESTIMONY_DAYS.length } },
      include: { person: { select: { id: true, firstName: true, email: true, phone: true, notificationPreferences: true } } },
    });
    for (const r of answered) {
      if (await this.prisma.testimony.count({ where: { sourcePrayerRequestId: r.id } })) continue;
      const since = days(now.getTime() - (r.answeredAt ?? r.createdAt).getTime());
      if (since < TESTIMONY_DAYS[r.testimonyPromptCount]) continue;
      if (await this.promptTestimony(r.id)) testimonies++;
    }
    return { checkIns, testimonies };
  }

  // Sends the next testimony invitation for an answered prayer (also called
  // straight away when the prayer is marked answered).
  async promptTestimony(prayerRequestId: string): Promise<boolean> {
    const r = await this.prisma.prayerRequest.findUnique({
      where: { id: prayerRequestId },
      include: { person: { select: { id: true, firstName: true, email: true, phone: true, notificationPreferences: true } } },
    });
    if (!r || r.testimonyPromptCount >= TESTIMONY_DAYS.length) return false;
    const token = r.updateToken ?? randomBytes(18).toString('base64url');
    const link = this.notifications.link(r.person ? `/portal/testimony?prayer=${r.id}` : `/testimony?prayer=${token}`);
    const ok = await this.sendPrayer(r, testimonyInvite(r.testimonyPromptCount + 1, link), `prayer.testimony.${r.testimonyPromptCount + 1}`);
    await this.prisma.prayerRequest.update({
      where: { id: r.id },
      data: { updateToken: token, testimonyPromptCount: { increment: 1 }, lastTestimonyPromptAt: new Date() },
    });
    return ok;
  }

  private async sendPrayer(
    r: { id: string; guestName: string | null; guestEmail: string | null; guestPhone: string | null; person: { id: string; firstName: string; email: string; phone: string | null; notificationPreferences: Prisma.JsonValue } | null },
    text: FollowUpText,
    templateKey: string,
  ): Promise<boolean> {
    if (r.person) {
      const c = await this.notifications.deliverNow([r.person], { type: NotificationType.PRAYER, subject: text.subject, body: text.body, sms: text.sms, templateKey, respectPreferences: true });
      return c.email + c.sms + c.portal > 0;
    }
    if (!r.guestEmail && !r.guestPhone) return false;
    // Guests have no portal; email and text only.
    const guest = { id: '', firstName: r.guestName?.split(' ')[0] ?? '', email: r.guestEmail ?? '', phone: r.guestPhone };
    let ok = false;
    if (guest.email) ok = await this.notifications.sendMessage(guest, text.subject, text.body, templateKey);
    if (guest.phone) ok = (await this.notifications.sendText(guest.phone, text.sms, guest.firstName, templateKey)) || ok;
    return ok;
  }

  // ---- Shared ------------------------------------------------------------

  private async send(p: Candidate, plan: Planned, type: NotificationType): Promise<boolean> {
    try {
      // Record first: if two servers ever ran this at once, only one sends.
      await this.prisma.followUpLog.create({ data: { personId: p.id, key: plan.key, summary: plan.summary } });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return false;
      throw err;
    }
    await this.notifications.deliverNow([p], { type, subject: plan.text.subject, body: plan.text.body, sms: plan.text.sms, templateKey: `followup.${plan.key}`, respectPreferences: true });
    return true;
  }
}
