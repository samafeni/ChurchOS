import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown, Optional } from '@nestjs/common';
import { backfillMemberNumbers } from '../../common/member-number';
import { ConfigService } from '@nestjs/config';
import { NotificationChannel, NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { EventsService } from '../events/events.service';
import { AppointmentsService } from '../appointments/appointments.service';
import { YoutubeSyncService } from '../sermons/youtube/youtube-sync.service';
import { FollowUpService } from '../followup/follow-up.service';
import { AssistantService } from '../assistant/assistant.service';
import { MinistryTeamsService } from '../ministry-teams/ministry-teams.service';
import { WhatsAppService } from '../assistant/whatsapp.service';
import { normalisePhone } from '../../common/validation/phone';
import { XeroService } from '../giving/xero.service';
import { DEFAULT_NOTIFICATION_PREFERENCES, NotificationsService } from '../notifications/notifications.service';
import { alertBus } from '../../common/alerts/alert-bus';
import { CommunityRemindersService } from './community-reminders.service';
import { TeamsAttendanceService } from '../attendance/teams-attendance.service';
import { QaService } from '../qa/qa.service';
import { ThanksgivingService } from '../thanksgiving/thanksgiving.service';
import { QaExcellenceService } from '../qa/qa-excellence.service';

const RUN_FROM_HOUR = 7; // 7am UK time
const CHECK_EVERY_MS = 10 * 60 * 1000;

// UK calendar date and hour for a moment in time.
export function londonParts(at: Date): { date: string; month: number; day: number; hour: number; weekday: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), weekday: parts.weekday };
}

// WhatsApp service reminders: Saturday 5–8pm for Sunday, Wednesday 3–6pm for
// the 7pm midweek service. Outside these hours (e.g. after a long outage)
// the reminder is skipped rather than sent late.
export function reminderDue(today: { weekday: string; hour: number }): 'sunday' | 'midweek' | null {
  if (today.weekday === 'Sat' && today.hour >= 17 && today.hour < 20) return 'sunday';
  if (today.weekday === 'Wed' && today.hour >= 15 && today.hour < 18) return 'midweek';
  return null;
}

// The midweek service ends at 8pm on Wednesday; its Teams report is read from then until midnight.
export function midweekAttendanceDue(today: { weekday: string; hour: number }): boolean {
  return today.weekday === 'Wed' && today.hour >= 20;
}

// Does a stored date (birthday, wedding day) fall on this UK month/day?
// 29 February is celebrated on 28 February in non-leap years.
/**
 * Today's celebrants for the church family. Spouses sharing a wedding
 * anniversary (same surname) are named together: "John & Mary Davies".
 */
export function celebrationList(items: { firstName: string; lastName: string; kind: 'birthday' | 'anniversary' }[]) {
  const lines: { icon: string; text: string }[] = [];
  for (const b of items.filter((i) => i.kind === 'birthday')) lines.push({ icon: '🎂', text: `${b.firstName} ${b.lastName}: birthday` });
  const couples = new Map<string, string[]>();
  for (const a of items.filter((i) => i.kind === 'anniversary')) {
    const key = a.lastName.trim().toLowerCase();
    couples.set(key, [...(couples.get(key) ?? []), a.firstName]);
  }
  for (const [key, names] of couples) {
    const surname = items.find((i) => i.kind === 'anniversary' && i.lastName.trim().toLowerCase() === key)!.lastName;
    lines.push({ icon: '💍', text: `${names.join(' & ')} ${surname}: wedding anniversary` });
  }
  return {
    email: lines.map((l) => `${l.icon} ${l.text}`).join('\n'),
    whatsapp: lines.map((l) => `${l.icon} *${l.text.replace(/: /, '*: ')}`).join('\n'),
  };
}

export function isSameDay(stored: Date | null, today: { month: number; day: number; date: string }): boolean {
  if (!stored) return false;
  const m = stored.getUTCMonth() + 1;
  const d = stored.getUTCDate();
  if (m === today.month && d === today.day) return true;
  const year = Number(today.date.slice(0, 4));
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return m === 2 && d === 29 && !leap && today.month === 2 && today.day === 28;
}

const ukDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

// Runs the church's daily jobs once per UK day, from 7am:
//  - moves weekly services on to their next date;
//  - sends birthday and wedding anniversary greetings (email and/or portal,
//    as each member has chosen; on by default);
//  - emails the pastors a list of today's celebrations;
//  - from 9am, sends the automatic follow-up (see FollowUpService).
// Checked every 10 minutes, so a restart or a quiet night never loses a day.
@Injectable()
export class DailyJobsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(DailyJobsService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
    private readonly appointments: AppointmentsService,
    private readonly youtube: YoutubeSyncService,
    private readonly followUp: FollowUpService,
    private readonly xero: XeroService,
    private readonly assistant: AssistantService,
    private readonly teams: MinistryTeamsService,
    private readonly whatsapp: WhatsAppService,
    private readonly reminders: CommunityRemindersService,
    @Optional() private readonly teamsAttendance?: TeamsAttendanceService,
    @Optional() private readonly qa?: QaService,
    @Optional() private readonly qaExcellence?: QaExcellenceService,
    @Optional() private readonly thanksgiving?: ThanksgivingService,
  ) {}

  onApplicationBootstrap() {
    if (this.config.get<string>('nodeEnv') === 'test') return;
    this.timer = setInterval(() => void this.tick(), CHECK_EVERY_MS);
    setTimeout(() => void this.tick(), 30_000);
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now = new Date()) {
    const today = londonParts(now);
    // New sermons from YouTube: every 3 hours, any time of day.
    try {
      if (await this.claim('youtube-sync', `${today.date}T${Math.floor(today.hour / 3)}`)) await this.youtube.sync();
    } catch (err) {
      this.logger.warn(`YouTube sync failed: ${(err as Error).message}`);
    }
    // Everyone gets a member number (RCCG-CPC-0020…); catches anyone missed.
    try {
      if (await this.claim('member-numbers', `${today.date}T${today.hour}`)) {
        const given = await backfillMemberNumbers(this.prisma);
        if (given) this.logger.log(`Gave ${given} member number(s)`);
      }
    } catch (err) {
      this.logger.warn(`Member numbers failed: ${(err as Error).message}`);
    }
    // Fellowships: new members are placed within the hour.
    try {
      if (await this.claim('fellowships', `${today.date}T${today.hour}`)) await this.teams.syncFellowships(now);
    } catch (err) {
      this.logger.warn(`Fellowship update failed: ${(err as Error).message}`);
    }
    if (today.hour < RUN_FROM_HOUR) return;
    try {
      if (await this.claim('weekly-services', today.date)) await this.events.rollWeeklyEventsForward(now);
      if (await this.claim('hod-handovers', today.date)) await this.handovers(now);
      if (await this.claim('appointment-reminders', today.date)) await this.appointments.sendReminders(now);
      if (await this.claim('greetings', today.date)) {
        const summary = await this.sendGreetings(today);
        await this.prisma.dailyJobRun.update({ where: { job_runDate: { job: 'greetings', runDate: today.date } }, data: { summary } });
      }
      if (await this.claim('xero-sync', today.date)) await this.xero.sync();
      // WhatsApp assistant messages are kept 12 months (privacy notice).
      if (await this.claim('assistant-purge', today.date)) {
        await this.assistant.purgeOld(now);
        await this.reminders.purgeOldPosts(now);
      }
      const due = reminderDue(today);
      if (due && (await this.claim(`whatsapp-${due}-reminder`, today.date))) {
        const summary = await this.reminders.sendReminders(due);
        await this.prisma.dailyJobRun.update({ where: { job_runDate: { job: `whatsapp-${due}-reminder`, runDate: today.date } }, data: { summary } });
      }
      // Family thanksgiving: Sunday's list to the pastors before 8am.
      try {
        await this.thanksgiving?.weekly(async (key) => this.claim(key, today.date));
        // Families: Monday-before and Saturday-evening reminders with their invitation link.
        await this.thanksgiving?.remindFamilies(async (key) => this.claim(key, today.date));
      } catch (err) {
        this.logger.warn(`Thanksgiving list failed: ${(err as Error).message}`);
      }
      // Quality assurance: remind department heads before checks are due and tell QA officers about overdue ones.
      if (this.qa) {
        try {
          await this.qa.remind(async (key) => this.claim(key, today.date));
          await this.qa.sendReports(async (key) => this.claim(key, today.date));
          if (today.hour >= 9) await this.qaExcellence?.monthlyReminder(async (key) => this.claim(key, today.date));
        } catch (err) {
          this.logger.warn(`QA reminders failed: ${(err as Error).message}`);
        }
      }
      // Midweek Teams attendance: the final report, read once the meeting is over
      // (Wednesday from 8pm, retried every 10 minutes until a report is found).
      if (midweekAttendanceDue(today) && this.teamsAttendance?.isConfigured && !(await this.ran('teams-attendance', today.date))) {
        try {
          const r = await this.teamsAttendance.capture(today.date);
          if (r && (await this.claim('teams-attendance', today.date))) {
            await this.prisma.dailyJobRun.update({ where: { job_runDate: { job: 'teams-attendance', runDate: today.date } }, data: { summary: `${r.count.total} joined, ${r.count.unidentified} not identified` } });
          }
        } catch (err) {
          this.logger.warn(`Teams attendance failed: ${(err as Error).message}`);
        }
      }
      // From 9am, so follow-up messages don't land too early on a Saturday.
      if (today.hour >= 9 && (await this.claim('follow-up', today.date))) {
        const summary = await this.followUp.run(now);
        await this.prisma.dailyJobRun.update({ where: { job_runDate: { job: 'follow-up', runDate: today.date } }, data: { summary } });
        this.logger.log(`Follow-up ${today.date}: ${summary}`);
      }
    } catch (err) {
      this.logger.error(`Daily jobs failed: ${(err as Error).message}`, (err as Error).stack);
      alertBus.raise('daily-jobs', 'The 7am daily jobs failed', `Greetings, reminders or weekly services may not have run today (${(err as Error).name}). They will retry in 10 minutes.`);
    }
  }

  // True only for the first caller of the day (database-enforced).
  private async ran(job: string, runDate: string): Promise<boolean> {
    return Boolean(await this.prisma.dailyJobRun.findUnique({ where: { job_runDate: { job, runDate } } }));
  }

  private async claim(job: string, runDate: string): Promise<boolean> {
    try {
      await this.prisma.dailyJobRun.create({ data: { job, runDate } });
      return true;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return false;
      throw err;
    }
  }

  async sendGreetings(today: { date: string; month: number; day: number }) {
    const people = await this.prisma.person.findMany({
      where: {
        OR: [{ dateOfBirth: { not: null } }, { weddingAnniversary: { not: null } }],
        NOT: { email: { endsWith: '@deleted.invalid' } },
      },
      select: { id: true, email: true, firstName: true, lastName: true, phone: true, dateOfBirth: true, weddingAnniversary: true, notificationPreferences: true },
    });

    const celebrated: string[] = [];
    // Shared with the church family (email + WhatsApp community), only for
    // celebrants who haven't switched "let the church family know" off.
    const shared: { id: string; firstName: string; lastName: string; kind: 'birthday' | 'anniversary' }[] = [];
    let emails = 0;
    let portal = 0;
    let texts = 0;
    let whatsapps = 0;
    const tw = this.config.get('twilio') ?? {};

    for (const p of people) {
      const kinds: ('birthday' | 'anniversary')[] = [];
      if (isSameDay(p.dateOfBirth, today)) kinds.push('birthday');
      if (isSameDay(p.weddingAnniversary, today)) kinds.push('anniversary');
      if (!kinds.length) continue;

      const prefs = { ...DEFAULT_NOTIFICATION_PREFERENCES, ...((p.notificationPreferences as Record<string, string[]> | null) ?? {}) };
      const channels = prefs.BIRTHDAY_ANNIVERSARY ?? [];
      const shares = NotificationsService.sharesCelebrations(p.notificationPreferences);
      const phone = normalisePhone(p.phone);

      for (const kind of kinds) {
        celebrated.push(`- ${p.firstName} ${p.lastName}: ${kind === 'birthday' ? 'birthday' : 'wedding anniversary'}${channels.length ? '' : ' (greetings turned off)'}${shares ? '' : ' (not shared with the church)'}`);
        if (shares) shared.push({ id: p.id, firstName: p.firstName, lastName: p.lastName, kind });
        if (channels.includes('EMAIL') && p.email) {
          const sent = kind === 'birthday' ? await this.notifications.sendBirthdayGreeting(p) : await this.notifications.sendAnniversaryGreeting(p);
          if (sent) emails++;
        }
        if (channels.includes('PORTAL')) {
          const { title, body } = await this.notifications.greetingText(kind, p.firstName);
          await this.prisma.notification.create({
            data: { personId: p.id, type: NotificationType.BIRTHDAY_ANNIVERSARY, channel: NotificationChannel.PORTAL, title, body },
          });
          portal++;
        }
        if (channels.includes('SMS') && phone && this.notifications.smsEnabled) {
          const text = await this.notifications.greetingMessage(kind, 'sms', p.firstName);
          if (await this.notifications.sendText(phone, text, p.firstName, `greeting.${kind}.sms`, p.id)) texts++;
        }
        // WhatsApp: only with the church's Meta-approved greeting template.
        const sid = kind === 'birthday' ? tw.waBirthdaySid : tw.waAnniversarySid;
        if (channels.length && phone && sid && this.whatsapp.isConfigured) {
          if (await this.whatsapp.sendTemplate(phone, sid, { '1': p.firstName || 'friend' })) whatsapps++;
        }
      }
    }

    let community = '';
    let familyEmails = 0;
    if (shared.length) {
      const list = celebrationList(shared);
      const date = ukDate(today.date);
      const message = await this.notifications.communityCelebrationMessage(date, list.whatsapp);
      community = `For the church WhatsApp community, tap to post (choose the group):\nhttps://wa.me/?text=${encodeURIComponent(message)}\n\nOr copy this:\n\n${message}`;
      // The community admins also get it on WhatsApp, ready to forward.
      try {
        await this.reminders.sendToAdmins('celebrations', message);
      } catch (err) {
        this.logger.warn(`Celebration post to admins failed: ${(err as Error).message}`);
      }
      // Everyone registered except today's celebrants; spaced, so not awaited.
      const celebrantIds = new Set(shared.map((s) => s.id));
      const family = await this.prisma.person.findMany({
        where: { NOT: [{ email: { endsWith: '@deleted.invalid' } }, { id: { in: [...celebrantIds] } }] },
        select: { id: true, email: true, firstName: true, notificationPreferences: true },
      });
      familyEmails = family.length;
      void this.notifications
        .sendChurchFamilyCelebration(family, date, list.email)
        .then((n) => this.logger.log(`Church family celebration email: ${n} sent`))
        .catch((err) => this.logger.warn(`Church family email failed: ${(err as Error).message}`));
    }

    if (celebrated.length) {
      await this.notifications.sendPastorsDigest(this.digestRecipients(), ukDate(today.date), celebrated.join('\n'), community);
    }
    this.logger.log(`Greetings ${today.date}: ${celebrated.length} celebrations, ${emails} emails, ${texts} texts, ${whatsapps} WhatsApp, ${portal} portal notes`);
    return { celebrations: celebrated.length, emails, portal, texts, whatsapps, churchFamily: familyEmails };
  }

  // Former heads of department: reminder the day before their 7-day
  // view-only handover ends, then the handover is closed.
  async handovers(now: Date) {
    const day = 24 * 60 * 60 * 1000;
    const due = await this.prisma.teamMembership.findMany({
      where: { isHod: false, hodHandoverExpiresAt: { not: null, lt: new Date(now.getTime() + 2 * day) } },
      include: { team: true, person: { select: { id: true, email: true, firstName: true } } },
    });
    for (const m of due) {
      const ends = m.hodHandoverExpiresAt!;
      if (ends <= now) {
        await this.prisma.teamMembership.update({ where: { id: m.id }, data: { hodHandoverExpiresAt: null } });
      } else if (londonParts(ends).date === londonParts(new Date(now.getTime() + day)).date) {
        this.notifications.deliver([m.person], {
          type: NotificationType.ANNOUNCEMENT,
          subject: `Handover for ${m.team.name} ends tomorrow`,
          body: `Your view-only handover access for the ${m.team.name} team ends tomorrow. Please pass anything outstanding to the new head of department. Thank you for serving!`,
          templateKey: 'team.hod-handover-reminder',
          respectPreferences: false,
        });
      }
    }
  }

  private digestRecipients(): string[] {
    const configured = this.config.get<string>('pastorsDigestEmails');
    return (configured || 'samuel.afeni@rccgcarlisle.org,christabel.afeni@rccgcarlisle.org')
      .split(',')
      .map((e) => e.trim())
      .filter(Boolean);
  }
}
