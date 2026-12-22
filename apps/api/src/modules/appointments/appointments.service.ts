import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AppointmentMode, AppointmentStatus, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { londonDate, londonLabel, londonToUtc } from '../../common/time/london';
import { WhatsAppService } from '../assistant/whatsapp.service';
import { CreateAppointmentDto, RespondAppointmentDto, SetAvailabilityDto } from './dto/create-appointment.dto';

const BOOK_AHEAD_DAYS = 28;
const MIN_NOTICE_MS = 12 * 60 * 60 * 1000;
const OPEN = [AppointmentStatus.REQUESTED, AppointmentStatus.CONFIRMED];

// Appointments with the pastors (§12.1): a member or visitor picks a free
// slot, the Super Admins are told, an admin confirms / moves / declines it,
// the person hears back each time, and both sides get a reminder at 7am on
// the day (DailyJobsService).
@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly notifications: NotificationsService,
    private readonly whatsapp: WhatsAppService,
  ) {}

  async findAvailability() {
    return this.prisma.appointmentAvailability.findMany({ orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] });
  }

  async setAvailability(dto: SetAvailabilityDto) {
    for (const r of dto.rows) {
      if (r.endTime <= r.startTime) throw new BadRequestException('Each period must end after it starts.');
    }
    await this.prisma.$transaction([
      this.prisma.appointmentAvailability.deleteMany({}),
      this.prisma.appointmentAvailability.createMany({ data: dto.rows }),
    ]);
    return this.findAvailability();
  }

  // Free slots for the next four weeks, in UK time, skipping anything
  // already requested or confirmed and anything less than 12 hours away.
  async freeSlots(now = new Date()) {
    const rows = await this.findAvailability();
    const taken = await this.prisma.appointment.findMany({
      where: { status: { in: OPEN }, scheduledAt: { gte: now } },
      select: { scheduledAt: true },
    });
    const takenSet = new Set(taken.map((t) => t.scheduledAt.getTime()));
    const slots: { startsAt: string; label: string }[] = [];

    for (let d = 0; d <= BOOK_AHEAD_DAYS; d++) {
      const { date, weekday } = londonDate(new Date(now.getTime() + d * 86_400_000));
      for (const r of rows.filter((x) => x.dayOfWeek === weekday)) {
        const end = londonToUtc(date, r.endTime).getTime();
        const step = (r.slotDurationMinutes + r.bufferMinutes) * 60_000;
        for (let t = londonToUtc(date, r.startTime).getTime(); t + r.slotDurationMinutes * 60_000 <= end; t += step) {
          if (t - now.getTime() < MIN_NOTICE_MS || takenSet.has(t)) continue;
          slots.push({ startsAt: new Date(t).toISOString(), label: londonLabel(new Date(t)) });
        }
      }
    }
    return slots;
  }

  // source WHATSAPP: booked by the Pastor's Assistant; email is optional and
  // updates go back to the person on WhatsApp.
  async book(dto: Omit<CreateAppointmentDto, 'guestEmail'> & { guestEmail?: string }, source: 'WEB' | 'WHATSAPP' = 'WEB') {
    const scheduledAt = new Date(dto.scheduledAt);
    const free = await this.freeSlots();
    if (!free.some((s) => new Date(s.startsAt).getTime() === scheduledAt.getTime())) {
      throw new BadRequestException('That time is no longer available. Please pick another.');
    }

    const parishId = await this.parishes.getActiveParishId();
    const venue = dto.mode === AppointmentMode.IN_PERSON ? (await this.parishes.getActiveSettings()).address : undefined;
    const email = dto.guestEmail?.trim().toLowerCase() || null;
    const person = email
      ? await this.prisma.person.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true, phone: true } })
      : await this.prisma.person.findFirst({ where: { phone: dto.guestPhone }, select: { id: true, phone: true } });
    if (person && !person.phone) await this.prisma.person.update({ where: { id: person.id }, data: { phone: dto.guestPhone } });

    const appt = await this.prisma.appointment.create({
      data: {
        parishId,
        personId: person?.id,
        mode: dto.mode,
        scheduledAt,
        venue,
        guestName: dto.guestName.trim(),
        guestEmail: email,
        guestPhone: dto.guestPhone,
        reason: dto.reason?.trim() || undefined,
        source,
      },
    });

    const admins = await this.notifications.superAdmins();
    this.notifications.deliver(admins, {
      type: NotificationType.ANNOUNCEMENT,
      subject: `Appointment request: ${appt.guestName}${source === 'WHATSAPP' ? ' (via WhatsApp assistant)' : ''}`,
      body: `${appt.guestName} would like to meet ${appt.mode === AppointmentMode.ONLINE ? 'online' : 'in person'} on ${londonLabel(scheduledAt)}.${appt.reason ? `\n\nAbout: ${appt.reason}` : ''}\n\nConfirm, move or decline it in Admin > Appointments.`,
      templateKey: 'appointment.request-admin',
      respectPreferences: false,
    });
    return { id: appt.id, scheduledAt: appt.scheduledAt, status: appt.status };
  }

  async listAdmin() {
    return this.prisma.appointment.findMany({
      where: { OR: [{ status: AppointmentStatus.REQUESTED }, { scheduledAt: { gte: new Date(Date.now() - 7 * 86_400_000) } }] },
      orderBy: { scheduledAt: 'asc' },
    });
  }

  async respond(id: string, dto: RespondAppointmentDto) {
    const appt = await this.prisma.appointment.findUnique({ where: { id } });
    if (!appt) throw new NotFoundException('Appointment not found');

    const note = dto.note?.trim() || null;
    const teamsLink = dto.onlineLink?.trim() || appt.teamsLink;
    let data: Record<string, unknown>;
    let subject: string;
    let body: string;

    switch (dto.action) {
      case 'CONFIRM':
        data = { status: AppointmentStatus.CONFIRMED, confirmedAt: new Date(), teamsLink, responseNote: note };
        subject = `Confirmed: your appointment on ${londonLabel(appt.scheduledAt)}`;
        body = `Your appointment with the pastor is confirmed for ${londonLabel(appt.scheduledAt)}.\n${this.where(appt.mode, appt.venue, teamsLink)}`;
        break;
      case 'RESCHEDULE': {
        if (!dto.scheduledAt) throw new BadRequestException('Choose the new date and time.');
        // "2026-12-23T14:00" from the admin screen is UK time, whatever
        // timezone the pastor's phone is set to.
        const local = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(dto.scheduledAt);
        const when = local ? londonToUtc(local[1], local[2]) : new Date(dto.scheduledAt);
        if (Number.isNaN(when.getTime()) || when < new Date()) throw new BadRequestException('Choose a future date and time.');
        data = { status: AppointmentStatus.CONFIRMED, confirmedAt: new Date(), scheduledAt: when, teamsLink, responseNote: note, reminderSentAt: null };
        subject = `New time: your appointment on ${londonLabel(when)}`;
        body = `Your appointment with the pastor has moved.\n\nNew time: ${londonLabel(when)}\n(It was ${londonLabel(appt.scheduledAt)}.)\n\n${this.where(appt.mode, appt.venue, teamsLink)}\n\nIf you added the old time to your calendar, please use the new link below to update it. If this time doesn't suit you, just reply to this email.`;
        break;
      }
      case 'DECLINE':
        data = { status: AppointmentStatus.CANCELLED, responseNote: note };
        subject = 'About your appointment request';
        body = `We're sorry, we can't meet at ${londonLabel(appt.scheduledAt)}. Please book another time on our Contact page, or reply to this email.`;
        break;
      case 'COMPLETE':
        return this.prisma.appointment.update({ where: { id }, data: { status: AppointmentStatus.COMPLETED } });
    }

    const updated = await this.prisma.appointment.update({ where: { id }, data });
    if (note) body += `\n\nNote from the pastor: ${note}`;
    if (updated.status === AppointmentStatus.CONFIRMED) body += `\n\nAdd it to your calendar: ${this.calendarLink(updated.id)}`;
    await this.tell(updated, subject, body);
    if (updated.source === 'WHATSAPP' && updated.guestPhone) {
      await this.whatsapp.send(updated.guestPhone, `*${subject}*\n\n${body.replace(/reply to this email/g, 'reply here')}`).catch(() => undefined);
    }
    return updated;
  }

  // 7am on the day: remind the person and the Super Admins.
  async sendReminders(now = new Date()) {
    const today = londonDate(now).date;
    const due = await this.prisma.appointment.findMany({
      where: { status: AppointmentStatus.CONFIRMED, reminderSentAt: null, scheduledAt: { gte: now, lt: new Date(now.getTime() + 36 * 3_600_000) } },
    });
    const todays = due.filter((a) => londonDate(a.scheduledAt).date === today);
    if (!todays.length) return 0;
    const admins = await this.notifications.superAdmins();
    for (const a of todays) {
      const where = this.where(a.mode, a.venue, a.teamsLink);
      await this.tell(a, `Reminder: your appointment today at ${londonLabel(a.scheduledAt).split(', ')[1]}`, `A reminder of your appointment with the pastor today, ${londonLabel(a.scheduledAt)}.\n${where}`);
      this.notifications.deliver(admins, {
        type: NotificationType.ANNOUNCEMENT,
        subject: `Today: appointment with ${a.guestName}`,
        body: `${londonLabel(a.scheduledAt)}, ${a.mode === AppointmentMode.ONLINE ? 'online' : 'in person'}.${a.guestPhone ? ` Phone: ${a.guestPhone}.` : ''}${a.reason ? `\n\nAbout: ${a.reason}` : ''}`,
        templateKey: 'appointment.reminder-admin',
        respectPreferences: false,
      });
      await this.prisma.appointment.update({ where: { id: a.id }, data: { reminderSentAt: new Date() } });
    }
    return todays.length;
  }

  // Minimal calendar file for "Add to calendar" (no personal details).
  async calendarFile(id: string): Promise<string> {
    const a = await this.prisma.appointment.findUnique({ where: { id } });
    if (!a || a.status !== AppointmentStatus.CONFIRMED) throw new NotFoundException('Appointment not found');
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = new Date(a.scheduledAt.getTime() + 60 * 60_000);
    const location = a.mode === AppointmentMode.ONLINE ? a.teamsLink ?? 'Online' : a.venue ?? '';
    const esc = (t: string) => t.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//RCCG Carlisle Prayer Chapel//Appointments//EN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${a.id}@rccgcarlisle.org`,
      // Goes up each time the appointment changes, so calendars replace the old time.
      `SEQUENCE:${Math.floor((a.confirmedAt ?? a.createdAt).getTime() / 1000) % 2147483647}`,
      `LAST-MODIFIED:${fmt(a.confirmedAt ?? a.createdAt)}`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(a.scheduledAt)}`,
      `DTEND:${fmt(end)}`,
      'SUMMARY:Appointment with the pastor (RCCG Carlisle Prayer Chapel)',
      `LOCATION:${esc(location)}`,
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n');
  }

  private where(mode: AppointmentMode, venue: string | null, link: string | null) {
    if (mode === AppointmentMode.ONLINE) return link ? `Join online: ${link}` : 'It will be online; the joining link will follow.';
    return `Where: ${venue ?? 'Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE'}`;
  }

  private calendarLink(id: string) {
    return `${this.notifications.portalUrl.replace(/\/portal$/, '')}/api/appointments/${id}/calendar.ics`;
  }

  // Email (and portal note if they have an account) to the person.
  private async tell(a: { personId: string | null; guestEmail: string | null; guestName: string | null }, subject: string, body: string) {
    if (a.personId) {
      const p = await this.prisma.person.findUnique({ where: { id: a.personId }, select: { id: true, email: true, firstName: true } });
      if (p) {
        this.notifications.deliver([p], { type: NotificationType.ANNOUNCEMENT, subject, body, templateKey: 'appointment.update', respectPreferences: false });
        return;
      }
    }
    if (a.guestEmail) await this.notifications.sendMessage({ email: a.guestEmail, firstName: a.guestName?.split(' ')[0] ?? '' }, subject, body, 'appointment.update');
  }
}
