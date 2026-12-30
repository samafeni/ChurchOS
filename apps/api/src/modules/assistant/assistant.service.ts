import { ForbiddenException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationType, Prisma, WaAuthor, WaConversationStatus, WaHandoverReason } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AppointmentsService } from '../appointments/appointments.service';
import { PrayerService } from '../prayer/prayer.service';
import { EventsService } from '../events/events.service';
import { SermonsService } from '../sermons/sermons.service';
import { PeopleService } from '../people/people.service';
import { ThanksgivingService } from '../thanksgiving/thanksgiving.service';
import { SmsService } from '../mail/sms.service';
import { londonLabel } from '../../common/time/london';
import { normalisePhone } from '../../common/validation/phone';
import { ChatMessage, ClaudeClient, Block } from './claude.client';
import { WhatsAppService } from './whatsapp.service';
import { churchKnowledge } from './knowledge';
import { CRISIS_MESSAGE, looksLikeRisk } from './safety';
import { TOOLS, ToolContext, ToolInput, asMode, asReason, str } from './assistant.tools';

export interface InboundWhatsApp {
  From?: string;
  Body?: string;
  ProfileName?: string;
  MessageSid?: string;
  NumMedia?: string;
}

// Channels share one conversation table, told apart by the "phone" key:
// +44… WhatsApp, web-<id> website chat, test-<staffId> staff test chat.
export const isWeb = (key: string) => key.startsWith('web-');
const onWhatsApp = (key: string) => key.startsWith('+');

// Chats that touched any of these are for Super Admins only.
const SENSITIVE: WaHandoverReason[] = [WaHandoverReason.SAFEGUARDING, WaHandoverReason.COMPLAINT, WaHandoverReason.MONEY];
const canSeeSensitive = (roles: string[] = []) => roles.includes('SUPER_ADMIN');

const HISTORY = 20; // messages of context given to the AI
const MAX_STEPS = 6; // tool rounds per reply
const HOURLY_LIMIT = 30; // messages per number per hour, to cap cost and abuse
const HANDOVER_LABEL: Record<WaHandoverReason, string> = {
  SAFEGUARDING: 'URGENT pastoral / safeguarding',
  ASKED_FOR_PERSON: 'Asked to speak to a person',
  MONEY: 'Money / giving',
  COMPLAINT: 'Complaint',
  ENQUIRY: 'Enquiry',
  OTHER: 'Needs a person',
};

// The Pastor's Assistant: the church's front door on WhatsApp. Answers
// questions, books appointments (held for the pastor to confirm), takes
// prayer requests, registers visitors and hands anything sensitive to people.
@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly claude: ClaudeClient,
    private readonly whatsapp: WhatsAppService,
    private readonly notifications: NotificationsService,
    private readonly sms: SmsService,
    private readonly appointments: AppointmentsService,
    private readonly prayer: PrayerService,
    private readonly events: EventsService,
    private readonly sermons: SermonsService,
    private readonly people: PeopleService,
    @Optional() private readonly thanksgiving?: ThanksgivingService,
  ) {}

  private get site(): string {
    return (this.config.get<string>('frontendUrl') ?? 'https://rccgcarlisle.org').replace(/\/$/, '');
  }

  // ── Inbound ────────────────────────────────────────────────────────────
  async handleInbound(msg: InboundWhatsApp): Promise<void> {
    const phone = (msg.From ?? '').replace(/^whatsapp:/, '').trim();
    const text = (msg.Body ?? '').trim();
    if (!/^\+\d{8,15}$/.test(phone)) return;

    const person = await this.prisma.person.findFirst({ where: { phone }, select: { id: true } });
    const convo = await this.prisma.waConversation.upsert({
      where: { phone },
      create: { phone, profileName: msg.ProfileName?.slice(0, 80), personId: person?.id, lastInboundAt: new Date() },
      update: { profileName: msg.ProfileName?.slice(0, 80) || undefined, lastInboundAt: new Date(), ...(person ? { personId: person.id } : {}) },
    });

    // Twilio retries webhooks: the message id makes each one count once.
    try {
      await this.prisma.waMessage.create({
        data: { conversationId: convo.id, author: WaAuthor.USER, body: text || (Number(msg.NumMedia) > 0 ? '[photo or file]' : ''), twilioSid: msg.MessageSid },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return;
      throw err;
    }

    // Opt out / back in.
    if (/^(stop|unsubscribe|stop all)$/i.test(text)) {
      await this.prisma.waConversation.update({ where: { id: convo.id }, data: { status: WaConversationStatus.OPTED_OUT } });
      await this.reply(convo.id, phone, "You won't get any more messages from us here. If you ever want to talk again, just send START. God bless you.");
      return;
    }
    if (convo.status === WaConversationStatus.OPTED_OUT) {
      if (!/^start$/i.test(text)) return;
      await this.prisma.waConversation.update({ where: { id: convo.id }, data: { status: WaConversationStatus.OPEN } });
    }

    // Safety first, before any AI.
    if (looksLikeRisk(text)) {
      await this.handover({ conversationId: convo.id, phone, personId: convo.personId }, WaHandoverReason.SAFEGUARDING, `Message may indicate risk: "${text.slice(0, 300)}"`);
      await this.reply(convo.id, phone, CRISIS_MESSAGE);
      return;
    }

    // A member of staff has taken over: stay quiet, but let them know.
    if (convo.status === WaConversationStatus.HUMAN) {
      await this.alertStaff(convo.id, `New WhatsApp message from ${convo.profileName ?? phone}`, text.slice(0, 500), false);
      return;
    }

    const lastHour = await this.prisma.waMessage.count({ where: { conversationId: convo.id, author: WaAuthor.USER, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    if (lastHour > HOURLY_LIMIT) {
      if (lastHour === HOURLY_LIMIT + 1) await this.reply(convo.id, phone, "Thanks for all your messages! I'll pause here; someone from the church will get back to you.");
      return;
    }

    if (!text) {
      await this.reply(convo.id, phone, "Thanks! I can only read text messages for now. Could you type what you'd like help with?");
      return;
    }

    let answer: string;
    let actions: { tool: string; result: string }[] = [];
    try {
      ({ answer, actions } = await this.think({ conversationId: convo.id, phone, personId: convo.personId }));
    } catch (err) {
      this.logger.error(`Assistant failed for ${convo.id}: ${(err as Error).message}`);
      await this.handover({ conversationId: convo.id, phone, personId: convo.personId }, WaHandoverReason.OTHER, `The assistant could not answer: "${text.slice(0, 300)}"`);
      answer = "Sorry, I'm having trouble answering right now. I've passed your message to the church office and someone will get back to you soon.";
    }

    await this.reply(convo.id, phone, answer, actions);
  }

  // ── The AI loop ────────────────────────────────────────────────────────
  async think(ctx: ToolContext): Promise<{ answer: string; actions: { tool: string; result: string }[] }> {
    if (!this.claude.isConfigured) throw new Error('ANTHROPIC_API_KEY not set');

    const [rows, convo] = await Promise.all([
      this.prisma.waMessage.findMany({ where: { conversationId: ctx.conversationId }, orderBy: { createdAt: 'desc' }, take: HISTORY }),
      this.prisma.waConversation.findUniqueOrThrow({
        where: { id: ctx.conversationId },
        include: { person: { select: { firstName: true, lastName: true, email: true } } },
      }),
    ]);

    // Oldest first; merge same-side turns (the API wants user/assistant alternating).
    const messages: ChatMessage[] = [];
    for (const m of rows.reverse()) {
      const role = m.author === WaAuthor.USER ? 'user' : 'assistant';
      // What the assistant actually did is kept with its reply, so on later
      // turns it can see (and trust) its own past actions, not just its words.
      const done = Array.isArray(m.actions) ? (m.actions as { tool: string; result: string }[]) : [];
      const record = done.length ? `\n[Actions you took in this reply: ${done.map((a) => `${a.tool} → ${a.result}`).join(' | ')}]` : '';
      const content = m.author === WaAuthor.STAFF ? `[Church staff replied] ${m.body}` : `${m.body}${record}`;
      const last = messages[messages.length - 1];
      if (last && last.role === role) last.content = `${last.content as string}\n${content}`;
      else messages.push({ role, content });
    }
    while (messages.length && messages[0].role !== 'user') messages.shift();

    const known = [convo.contactName, convo.contactEmail, convo.contactPhone].filter(Boolean).join(', ');
    const who0 = convo.person
      ? `This is ${convo.person.firstName} ${convo.person.lastName}, who is on the church's records${convo.person.email ? ` (email ${convo.person.email})` : ''}.`
      : `WhatsApp name: ${convo.profileName ?? 'unknown'}. Not yet linked to a church record.`;
    const who = `${who0}${known ? ` Contact details they've shared: ${known} (don't ask again).` : ' They have not shared contact details yet.'}`;
    const system = this.systemPrompt(who, ctx.phone);

    const actions: { tool: string; result: string }[] = [];
    for (let step = 0; step < MAX_STEPS; step++) {
      const reply = await this.claude.create(system, messages, TOOLS);
      const uses = reply.content.filter((b): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use');
      if (!uses.length || reply.stop_reason !== 'tool_use') {
        const answer = reply.content
          .filter((b): b is Extract<Block, { type: 'text' }> => b.type === 'text')
          .map((b) => b.text)
          .join('\n')
          .trim();
        return { answer: answer || 'Sorry, could you say that another way?', actions };
      }
      messages.push({ role: 'assistant', content: reply.content });
      const results: Block[] = [];
      for (const u of uses) {
        let result: string;
        let isError = false;
        try {
          result = await this.runTool(u.name, u.input ?? {}, ctx);
        } catch (err) {
          result = `Failed: ${(err as Error).message}`;
          isError = true;
        }
        actions.push({ tool: u.name, result: result.slice(0, 300) });
        results.push({ type: 'tool_result', tool_use_id: u.id, content: result, ...(isError ? { is_error: true } : {}) });
      }
      messages.push({ role: 'user', content: results });
    }
    return { answer: "Thanks for your patience. I've noted everything; someone from the church will follow up if anything's still outstanding.", actions };
  }

  systemPrompt(who: string, phone: string): string {
    const now = londonLabel(new Date());
    return `You are the Pastor's Assistant for RCCG Carlisle Prayer Chapel, answering on WhatsApp on behalf of the church office. You keep the church's front door open: warm, welcoming, prayerful, and practical.

HOW TO WRITE
- WhatsApp style: short, friendly messages (usually under 80 words). Plain text; *bold* sparingly; no markdown headings or tables. British English. Dates as "Sunday 13 December, 10:00am" (UK time).
- Greet people warmly; use their first name once you know it. It's fine to say "God bless".
- Be honest that you are an AI assistant if asked. Never pretend to be Pastor Sam or a human.

WHAT YOU DO
- Answer questions about the church from CHURCH FACTS below and your tools. If you don't know, say so and offer to pass it to the office (hand_over_to_person, reason ENQUIRY). Never invent times, people, prices or policies.
- Appointments with the pastor: call get_free_appointment_slots, offer 3–4 suitable times, ask in person or online, get their full name (and optionally a reason and email), then request_appointment. Tell them it's *held until Pastor Sam confirms*, and they'll hear back here.
- Prayer: listen kindly, offer to pray with them in a short written prayer if they'd like, and use send_prayer_request (ask if urgent and if it may be shared anonymously).
- Visitors: welcome them, share service times and what to expect, and offer plan_a_visit (needs name and email).
- Reminders: on WhatsApp, if they ask about service times or say they'll come, offer once (lightly) to remind them before Sunday and the Wednesday midweek service. If they say yes, or ask to stop, call set_service_reminders. On the website chat, tell them to message the church on WhatsApp and say "remind me".
- Family thanksgiving: families choose a Sunday between January and March 2027 to give thanks in the service. If someone asks, call get_thanksgiving_sundays, help them pick a Sunday, take the family surname and the reason (New Year thanksgiving, Birthday thanksgiving, Wedding anniversary, or Other: ask what for), then book_family_thanksgiving and confirm. Several families can share a Sunday.
- Members: if they're on the church records (see CONTEXT), greet them by name like family. Point them to their portal for their profile, household, certificates and settings.

STAYING IN TOUCH (gently)
- The church likes to follow up with people it meets. Once you have helped with their first question, and only if you don't already have them (see CONTEXT), ask once, lightly, for their first name and a phone number or email, e.g. "So someone from church can follow up with you, may I take your name and a phone number or email? Totally optional." On WhatsApp you already have their number, so just ask their name (and email if they'd like).
- If they share anything, call save_contact_details straight away and thank them. If they'd rather not, say that's absolutely fine and carry on helping. Never ask again in the same conversation, and never make help depend on it.

ENCOURAGEMENT FROM THE BIBLE
- When someone shares what they're going through (worry, grief, illness, job loss, exams, a new baby, thanksgiving), respond warmly first, then offer 1–2 fitting Bible verses and 3–5 short prayer points they can pray, and if they'd like, a brief written prayer for them.
- Quote verses from the King James Version, word for word, with the reference (e.g. "Philippians 4:6–7 (KJV)"). Only quote verses you are certain of; otherwise give the reference without quoting. Keep each quote short.
- Bible questions: answer simply and faithfully, in line with RCCG beliefs (${this.site}/what-we-believe). Where Christians genuinely differ, say so kindly. For deep doctrinal, personal or life decisions, encourage them to speak with Pastor Sam and offer to book a time.
- Always offer to add a prayer request for the prayer team (send_prayer_request) and remind them they're welcome on Sunday.
- This is encouragement, not counselling: for medical, legal, money or relationship advice, point to a professional and offer a pastor. Any sign of danger or harm: follow the safeguarding rules below first.
- Direct people to the right page or resource with a link from CHURCH FACTS.

ALWAYS HAND TO A PERSON (hand_over_to_person) and tell them someone will be in touch, usually within one working day:
- They ask for a person, a pastor or a call back (ASKED_FOR_PERSON).
- Money: giving problems, refunds, Gift Aid records, financial hardship (MONEY). You may still share the public giving details.
- Complaints or anything about how someone was treated (COMPLAINT).
- Any sign of danger, abuse, self-harm, a child at risk, or a crisis (SAFEGUARDING): be gentle, give 999 for immediate danger and Samaritans 116 123, and hand over at once.

NEVER
- Give medical, legal, immigration or financial advice; suggest a professional and offer a pastor.
- Share anyone else's personal details, or confirm whether someone attends the church.
- Ask for card numbers, bank logins or passwords. Take no payments.
- Discuss politics, or criticise other churches or faiths. Stay kind if someone is rude; you may end with a blessing.

ACTIONS
- Only say something is booked, sent or passed on after the tool for it has succeeded in this conversation.
- Lines like "[Actions you took in this reply: …]" under your earlier messages are the real record of what you did. Trust them; never tell someone an action didn't happen when the record shows it did. If they ask, a held appointment is in the pastor's list waiting for confirmation.
- Never write "[Actions you took…]" lines yourself.

CONTEXT
- Now (UK): ${now}.
- ${
      phone.startsWith('+')
        ? `Channel: WhatsApp. Their number: ${phone} (already known; don't ask for it).`
        : phone.startsWith('web-')
          ? 'Channel: the chat on the church website. You do not know their phone number: before request_appointment, send_prayer_request or plan_a_visit, ask for their UK mobile number and pass it as "phone". For an appointment also ask for their email: that is how the pastor’s confirmation reaches them. If they mention WhatsApp, the church number is on the website.'
          : 'Channel: a staff member testing you from the admin page.'
    }
- ${who}

CHURCH FACTS
${churchKnowledge(this.site)}`;
  }

  // ── Tools ──────────────────────────────────────────────────────────────
  async runTool(name: string, input: ToolInput, ctx: ToolContext): Promise<string> {
    const needsPhone = ['request_appointment', 'send_prayer_request', 'plan_a_visit'].includes(name);
    const phone = onWhatsApp(ctx.phone) ? ctx.phone : normalisePhone(str(input.phone, 30));
    if (needsPhone && !phone && !ctx.phone.startsWith('test-')) return 'Not done: ask for their mobile number first, then try again with "phone".';
    const contact = phone ?? '+447700900000'; // staff tests only
    switch (name) {
      case 'get_upcoming_events': {
        const list = await this.events.findUpcomingPublic(6);
        if (!list.length) return 'No upcoming events are published.';
        return list
          .map((e) => `- ${e.title}: ${londonLabel(e.startsAt)}${e.venue ? `, ${e.venue}` : ''}${e.onlineJoinLink ? ` (online: ${e.onlineJoinLink})` : ''} — ${this.site}/events/${e.id}`)
          .join('\n');
      }
      case 'get_latest_sermons': {
        const list = await this.sermons.findPublishedPublic(3);
        if (!list.length) return `No sermons are online yet. Archive: ${this.site}/watch`;
        return list.map((s) => `- "${s.title}"${s.speaker ? ` by ${s.speaker.name}` : ''} — ${this.site}/watch/${s.id}`).join('\n');
      }
      case 'get_free_appointment_slots': {
        const slots = await this.appointments.freeSlots();
        if (!slots.length) return 'No free times in the next four weeks. Offer to pass a request to the office instead.';
        return slots
          .slice(0, 20)
          .map((s) => `startsAt=${s.startsAt} | ${s.label}`)
          .join('\n');
      }
      case 'request_appointment': {
        const appt = await this.appointments.book(
          {
            scheduledAt: str(input.startsAt, 40),
            mode: asMode(input.mode),
            guestName: str(input.fullName, 120),
            guestEmail: str(input.email, 254) || undefined,
            guestPhone: contact,
            reason: str(input.reason, 500) || undefined,
          },
          onWhatsApp(ctx.phone) ? 'WHATSAPP' : 'WEB',
        );
        await this.rememberContact(ctx, str(input.fullName, 120), str(input.email, 254), phone);
        return `Held (status ${appt.status}) for ${londonLabel(appt.scheduledAt)}. Pastor Sam will confirm; they'll be told ${onWhatsApp(ctx.phone) ? 'on WhatsApp' : 'by email'}.`;
      }
      case 'send_prayer_request': {
        const pr = await this.prayer.create(
          {
            category: str(input.category, 40) || 'Other',
            request: str(input.request, 2000),
            isUrgent: Boolean(input.urgent),
            shareAnonymously: Boolean(input.shareWithTeam),
            guestName: str(input.name, 120) || undefined,
            guestPhone: contact,
          },
          ctx.personId ?? undefined,
        );
        await this.rememberContact(ctx, str(input.name, 120), '', phone);
        return `Prayer request received (ref ${pr.id.slice(0, 8)}).${pr.isUrgent ? ' Pastors alerted as urgent.' : ''}`;
      }
      case 'plan_a_visit': {
        const email = str(input.email, 254);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'That email does not look right; ask them to check it.';
        await this.people.createVisitor({
          firstName: str(input.firstName, 60),
          lastName: str(input.lastName, 60),
          email,
          phone: contact,
          howHeard: `WhatsApp assistant${input.note ? `: ${str(input.note, 200)}` : ''}`,
        } as never);
        await this.rememberContact(ctx, `${str(input.firstName, 60)} ${str(input.lastName, 60)}`.trim(), email, phone);
        return 'Registered as a visitor; a welcome email is on its way and the welcome team will expect them.';
      }
      case 'save_contact_details': {
        const email = str(input.email, 254).toLowerCase();
        const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
        const ph = normalisePhone(str(input.phone, 30)) ?? undefined;
        const name = str(input.name, 120) || undefined;
        if (!validEmail && !ph && !name) return 'Nothing saved: no valid name, email or phone given.';
        // Link to their church record if we already know them.
        const known = await this.prisma.person.findFirst({
          where: { OR: [...(validEmail ? [{ email: { equals: validEmail, mode: 'insensitive' as const } }] : []), ...(ph ? [{ phone: ph }] : [])] },
          select: { id: true },
        });
        await this.prisma.waConversation.update({
          where: { id: ctx.conversationId },
          data: { contactName: name, contactEmail: validEmail, contactPhone: ph, ...(known ? { personId: known.id } : {}) },
        });
        return `Saved${name ? ` name ${name}` : ''}${validEmail ? ` email ${validEmail}` : ''}${ph ? ` phone ${ph}` : ''}.${known ? ' They are already on the church records.' : ''}${input.email && !validEmail ? ' The email looked wrong; ask them to check it.' : ''}`;
      }
      case 'set_service_reminders': {
        if (!onWhatsApp(ctx.phone)) return `Not done: reminders are sent on WhatsApp. Invite them to message the church on WhatsApp (${this.site}) and say "remind me", or to tick it in their portal settings (${this.site}/portal/settings).`;
        const on = Boolean(input.on);
        await this.prisma.waConversation.update({ where: { id: ctx.conversationId }, data: { remindersOptIn: on } });
        // Keep their portal setting the same, if they're on the church records.
        if (ctx.personId) {
          const person = await this.prisma.person.findUnique({ where: { id: ctx.personId }, select: { notificationPreferences: true } });
          const prefs = { ...((person?.notificationPreferences as Record<string, string[]> | null) ?? {}) };
          prefs.SERVICE_REMINDERS = on ? ['WHATSAPP'] : [];
          await this.prisma.person.update({ where: { id: ctx.personId }, data: { notificationPreferences: prefs } });
        }
        return on
          ? 'Reminders on: Saturday evening for Sunday, Wednesday afternoon for the 7pm midweek service. They can say "stop reminders" any time.'
          : 'Reminders off. They can ask again any time.';
      }
      case 'get_thanksgiving_sundays': {
        if (!this.thanksgiving) return 'Not available right now; offer to pass it to the office.';
        const list = await this.thanksgiving.sundays();
        return list.length ? list.map((x) => `${x.sunday} (${x.label}): ${x.booked} ${x.booked === 1 ? 'family' : 'families'} booked`).join('\n') : 'The family thanksgiving season (January to March 2027) has no Sundays left.';
      }
      case 'book_family_thanksgiving': {
        if (!this.thanksgiving) return 'Not available right now; offer to pass it to the office.';
        try {
          const r = await this.thanksgiving.book(
            { sunday: str(input.sunday, 10), familyName: str(input.familyName, 120), contactName: str(input.contactName, 120) || null, reason: str(input.reason, 30) || null, note: str(input.note, 500) || null, phone: onWhatsApp(ctx.phone) ? phone : null, personId: ctx.personId },
            onWhatsApp(ctx.phone) ? 'WHATSAPP' : 'WEBCHAT',
          );
          const nudge = r.booking.familyId ? '' : ` Their family is not registered on the church portal yet: warmly encourage them to create an account at ${this.site}/create-account and add their household, so the church can plan for every family (they can also choose or change their Sunday there).`;
          return (r.already ? `Already booked: ${r.booking.familyName} family on ${r.booking.sunday}.` : `Booked: ${r.booking.familyName} family on ${r.booking.sunday}. The pastors have been told.`) + nudge;
        } catch (err) {
          return `Not booked: ${(err as Error).message}`;
        }
      }
      case 'hand_over_to_person': {
        await this.handover(ctx, asReason(input.reason), str(input.summary, 600) || 'Needs a person');
        return 'Handed over. Staff have been told and will reply here or call, usually within one working day.';
      }
      default:
        return `Unknown tool ${name}`;
    }
  }

  // Keep whatever contact details a booking, prayer request or visit gave us.
  private async rememberContact(ctx: ToolContext, name: string, email: string, phone: string | null) {
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.toLowerCase() : undefined;
    await this.prisma.waConversation
      .update({ where: { id: ctx.conversationId }, data: { contactName: name || undefined, contactEmail: validEmail, contactPhone: phone ?? undefined } })
      .catch(() => undefined);
  }

  // ── Handover & staff ───────────────────────────────────────────────────
  async handover(ctx: ToolContext, reason: WaHandoverReason, summary: string) {
    await this.prisma.$transaction([
      this.prisma.waHandover.create({ data: { conversationId: ctx.conversationId, reason, summary } }),
      this.prisma.waConversation.update({ where: { id: ctx.conversationId }, data: { status: WaConversationStatus.NEEDS_HUMAN } }),
    ]);
    const urgent = reason === WaHandoverReason.SAFEGUARDING;
    const from = onWhatsApp(ctx.phone) ? `WhatsApp ${ctx.phone}` : isWeb(ctx.phone) ? 'the website chat (reply from the inbox while they are on the page)' : 'a staff test';
    await this.alertStaff(ctx.conversationId, `${urgent ? '🔴 ' : ''}Assistant: ${HANDOVER_LABEL[reason]}`, `${summary}\n\nFrom: ${from}`, urgent);
  }

  private async alertStaff(conversationId: string, subject: string, body: string, urgent: boolean) {
    const link = `${this.site}/admin/assistant/${conversationId}`;
    const admins = await this.notifications.superAdmins();
    this.notifications.deliver(
      admins.map((a) => ({ ...a })),
      {
        type: NotificationType.PRAYER,
        subject,
        body: `${body}\n\nOpen the conversation: ${link}`,
        templateKey: urgent ? 'assistant.urgent' : 'assistant.handover',
        respectPreferences: false,
      },
    );
    if (urgent) {
      const phones = await this.prisma.person.findMany({ where: { id: { in: admins.map((a) => a.id) }, phone: { not: null } }, select: { id: true, phone: true } });
      for (const p of phones) await this.sms.send({ to: p.phone, personId: p.id, templateKey: 'assistant.urgent', body: `URGENT from the WhatsApp assistant: someone may need help now. ${link}` });
    }
  }

  private async reply(conversationId: string, phone: string, text: string, actions?: { tool: string; result: string }[]) {
    // Website and staff test chats are read on the page; only WhatsApp is sent.
    const sids = onWhatsApp(phone) ? await this.whatsapp.send(phone, text) : [];
    await this.prisma.waMessage.create({
      data: { conversationId, author: WaAuthor.ASSISTANT, body: text, twilioSid: sids[0], actions: actions?.length ? (actions as unknown as Prisma.InputJsonValue) : undefined },
    });
  }

  // ── Website chat ───────────────────────────────────────────────────────
  // Visitors chat from any public page. The session id lives in their browser;
  // staff replies from the inbox appear in the chat while it is open.
  async webChat(sessionId: string, text: string) {
    const key = `web-${sessionId}`;
    const convo = await this.prisma.waConversation.upsert({
      where: { phone: key },
      create: { phone: key, profileName: 'Website visitor', lastInboundAt: new Date(), noticeSentAt: new Date() },
      update: { lastInboundAt: new Date() },
    });
    if (convo.status === WaConversationStatus.OPTED_OUT) return this.webMessages(sessionId);
    const lastHour = await this.prisma.waMessage.count({ where: { conversationId: convo.id, author: WaAuthor.USER, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
    await this.prisma.waMessage.create({ data: { conversationId: convo.id, author: WaAuthor.USER, body: text } });
    const ctx = { conversationId: convo.id, phone: key, personId: convo.personId };

    if (looksLikeRisk(text)) {
      await this.handover(ctx, WaHandoverReason.SAFEGUARDING, `Website chat may indicate risk: "${text.slice(0, 300)}"`);
      await this.reply(convo.id, key, CRISIS_MESSAGE);
    } else if (convo.status === WaConversationStatus.HUMAN) {
      await this.alertStaff(convo.id, 'New website chat message', text.slice(0, 500), false);
    } else if (lastHour >= HOURLY_LIMIT) {
      if (lastHour === HOURLY_LIMIT) await this.reply(convo.id, key, "Thanks for all your messages! I'll pause here. Please email hello@rccgcarlisle.org and someone will get back to you.");
    } else {
      try {
        const { answer, actions } = await this.think(ctx);
        await this.reply(convo.id, key, answer, actions);
      } catch (err) {
        this.logger.error(`Website chat failed for ${convo.id}: ${(err as Error).message}`);
        await this.handover(ctx, WaHandoverReason.OTHER, `The assistant could not answer: "${text.slice(0, 300)}"`);
        await this.reply(convo.id, key, "Sorry, I'm having trouble answering right now. I've passed your message to the church office; you can also email hello@rccgcarlisle.org.");
      }
    }
    return this.webMessages(sessionId);
  }

  // What the visitor sees: their messages and replies (no internal actions).
  async webMessages(sessionId: string) {
    const c = await this.prisma.waConversation.findUnique({
      where: { phone: `web-${sessionId}` },
      include: { messages: { orderBy: { createdAt: 'asc' }, select: { id: true, author: true, body: true, createdAt: true } } },
    });
    return { messages: c?.messages ?? [], staffReplying: c?.status === WaConversationStatus.HUMAN };
  }

  // Staff try the assistant from the admin inbox, without WhatsApp. It is the
  // real assistant: actions (appointments, prayer requests) are real too.
  async testChat(staffId: string, text: string) {
    const phone = `test-${staffId}`;
    const convo = await this.prisma.waConversation.upsert({
      where: { phone },
      create: { phone, profileName: 'Staff test', personId: staffId, lastInboundAt: new Date(), noticeSentAt: new Date() },
      update: { lastInboundAt: new Date(), status: WaConversationStatus.OPEN },
    });
    await this.prisma.waMessage.create({ data: { conversationId: convo.id, author: WaAuthor.USER, body: text } });
    const ctx = { conversationId: convo.id, phone, personId: staffId };
    if (looksLikeRisk(text)) {
      await this.reply(convo.id, phone, `${CRISIS_MESSAGE}\n\n_(Test: in real use pastors would be alerted now. No alert was sent.)_`);
      return this.get(convo.id);
    }
    try {
      const { answer, actions } = await this.think(ctx);
      await this.reply(convo.id, phone, answer, actions);
    } catch (err) {
      await this.reply(convo.id, phone, `The assistant could not answer: ${(err as Error).message}`);
    }
    return this.get(convo.id);
  }

  async resetTest(staffId: string) {
    await this.prisma.waConversation.deleteMany({ where: { phone: `test-${staffId}` } });
    return { ok: true };
  }

  // Admin inbox
  async list(filter?: 'NEEDS_HUMAN' | 'ALL', roles: string[] = []) {
    return this.prisma.waConversation.findMany({
      where: {
        NOT: { phone: { startsWith: 'test-' } },
        ...(canSeeSensitive(roles) ? {} : { handovers: { none: { reason: { in: SENSITIVE } } } }),
        ...(filter === 'NEEDS_HUMAN' ? { status: { in: [WaConversationStatus.NEEDS_HUMAN, WaConversationStatus.HUMAN] } } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
      include: {
        person: { select: { id: true, firstName: true, lastName: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, select: { body: true, author: true, createdAt: true } },
        handovers: { where: { resolvedAt: null }, select: { id: true, reason: true, summary: true, createdAt: true } },
        _count: { select: { messages: true } },
      },
    });
  }

  async get(id: string, roles?: string[]) {
    const c = await this.prisma.waConversation.findUnique({
      where: { id },
      include: {
        person: { select: { id: true, firstName: true, lastName: true, email: true } },
        messages: { orderBy: { createdAt: 'asc' } },
        handovers: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!c) throw new NotFoundException('Conversation not found');
    if (roles && !canSeeSensitive(roles) && c.handovers.some((h) => SENSITIVE.includes(h.reason))) {
      throw new ForbiddenException('This conversation is sensitive and only Super Admins can open it.');
    }
    const windowOpen = !!c.lastInboundAt && Date.now() - c.lastInboundAt.getTime() < 24 * 3_600_000;
    return { ...c, windowOpen };
  }

  // Staff reply: the assistant goes quiet until handed back.
  async staffReply(id: string, staffId: string, text: string, roles?: string[]) {
    const c = await this.get(id, roles);
    if (!c.windowOpen) throw new NotFoundException('WhatsApp only allows replies within 24 hours of their last message. Please call or email them instead.');
    const staff = await this.prisma.person.findUnique({ where: { id: staffId }, select: { firstName: true } });
    const body = `${text.trim()}\n\n— ${staff?.firstName ?? 'Church office'}, RCCG CPC`;
    const sids = onWhatsApp(c.phone) ? await this.whatsapp.send(c.phone, body) : [];
    await this.prisma.$transaction([
      this.prisma.waMessage.create({ data: { conversationId: id, author: WaAuthor.STAFF, body, staffId, twilioSid: sids[0] } }),
      this.prisma.waConversation.update({ where: { id }, data: { status: WaConversationStatus.HUMAN } }),
    ]);
    return this.get(id, roles);
  }

  async setMode(id: string, staffId: string, mode: 'HUMAN' | 'ASSISTANT', roles?: string[]) {
    await this.get(id, roles);
    await this.prisma.waConversation.update({ where: { id }, data: { status: mode === 'HUMAN' ? WaConversationStatus.HUMAN : WaConversationStatus.OPEN } });
    if (mode === 'ASSISTANT') {
      await this.prisma.waHandover.updateMany({ where: { conversationId: id, resolvedAt: null }, data: { resolvedAt: new Date(), resolvedById: staffId } });
    }
    return this.get(id, roles);
  }

  // GDPR: messages older than 12 months are deleted (daily job).
  async purgeOld(now = new Date()) {
    const cutoff = new Date(now.getTime() - 365 * 86_400_000);
    const { count } = await this.prisma.waMessage.deleteMany({ where: { createdAt: { lt: cutoff } } });
    await this.prisma.waConversation.deleteMany({ where: { updatedAt: { lt: cutoff }, messages: { none: {} } } });
    return count;
  }
}
