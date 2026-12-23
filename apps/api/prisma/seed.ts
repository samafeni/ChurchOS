import { Prisma, PrismaClient, RoleName, EventType, EventFormat, EventPublishState } from '@prisma/client';
import { church } from '@churchos/church-config';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';
import {
  BIRTHDAY_GREETING_SMS,
  ANNIVERSARY_GREETING_SMS,
  BIRTHDAY_GREETING_WHATSAPP,
  ANNIVERSARY_GREETING_WHATSAPP,
  CHURCH_FAMILY_CELEBRATION_EMAIL,
  COMMUNITY_CELEBRATION_WHATSAPP,
} from '../src/modules/notifications/email-defaults';

const prisma = new PrismaClient();

async function main() {
  const c = church;
  const parish = await prisma.parish.upsert({
    where: { id: c.seed.parishId },
    update: {},
    create: {
      id: c.seed.parishId,
      name: c.name,
      isActive: true,
    },
  });

  await prisma.parishSettings.upsert({
    where: { parishId: parish.id },
    update: {},
    create: {
      parishId: parish.id,
      legalName: c.name,
      charityNumber: c.charityNumber,
      tagline: c.tagline,
      address: c.address,
      serviceTimesJson: c.seed.serviceTimesJson as Prisma.InputJsonValue,
      brandColorsJson: c.seed.brandColorsJson,
      socialLinksJson: c.seed.socialLinksJson as Prisma.InputJsonValue,
      bankAccountName: c.bank.accountName,
      bankAccountNumber: c.bank.accountNumber,
      bankSortCode: c.bank.sortCode,
      whatsappCommunityLink: c.whatsappCommunityLink,
      // All deferred integrations start OFF — see ADR-005.
      oauthLoginEnabled: false,
      socialAutoPostEnabled: false,
      xeroReconciliationEnabled: false,
      whatsappBusinessApiEnabled: false,
    },
  });

  // Reserved 0001-0019 for Pastor/pastoral team; general members start at 0020.
  await prisma.numberSequence.upsert({
    where: { parishId_type: { parishId: parish.id, type: 'MEMBER' } },
    update: {},
    create: { parishId: parish.id, type: 'MEMBER', nextValue: 20 },
  });
  await prisma.numberSequence.upsert({
    where: { parishId_type: { parishId: parish.id, type: 'VOLUNTEER' } },
    update: {},
    create: { parishId: parish.id, type: 'VOLUNTEER', nextValue: 1 },
  });

  // Bootstrap Super Admin / Pastor. With SEED_ADMIN_PASSWORD set (one-off,
  // at first deploy, read from the secret store) the pastor can sign in
  // straight away; otherwise the password is random and the pastor uses
  // "Forgot password" once email is configured. Only applies when the
  // account is first created — never overwrites an existing password.
  const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (seedAdminPassword !== undefined && seedAdminPassword.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters');
  }
  const pastorPasswordHash = await bcrypt.hash(seedAdminPassword || randomUUID(), 12);
  const pastor = await prisma.person.upsert({
    where: { email: c.seed.pastorEmail },
    update: {},
    create: {
      parishId: parish.id,
      memberNumber: `${c.codes.memberPrefix}-0001`,
      firstName: c.seed.pastorFirstName,
      lastName: c.seed.pastorLastName,
      email: c.seed.pastorEmail,
      status: 'LEADER',
      lifecycleStage: 'LEADER',
      pastoralStatus: 'ENGAGED',
      referralCode: `${c.codes.referralPrefix}-0001`,
      passwordHash: pastorPasswordHash,
      twoFactorEnabled: false, // enforced at login, not seed time
      isBaptised: true,
    },
  });

  await prisma.personRole.upsert({
    where: { personId_role: { personId: pastor.id, role: RoleName.SUPER_ADMIN } },
    update: {},
    create: { personId: pastor.id, role: RoleName.SUPER_ADMIN },
  });

  // Recurring services — auto-created per spec §6.6, from the church's
  // own list. Existing rows are never changed here.
  const now = new Date();
  for (const e of c.seed.events) {
    const startsAt = new Date(now);
    startsAt.setDate(now.getDate() + ((7 - now.getDay() + e.weekday) % 7 || 7));
    const [hours, minutes] = e.start.split(':').map(Number);
    startsAt.setHours(hours, minutes, 0, 0);
    await prisma.event.upsert({
      where: { id: e.id },
      update: {},
      create: {
        id: e.id,
        parishId: parish.id,
        title: e.title,
        description: e.description,
        type: EventType[e.type],
        format: EventFormat[e.format],
        startsAt,
        endsAt: new Date(startsAt.getTime() + e.minutes * 60 * 1000),
        venue: e.inPerson ? c.address : undefined,
        onlineJoinLink: e.inPerson ? undefined : null, // populated per-occurrence by the Events module
        isRecurring: true,
        recurrenceRule: e.recurrenceRule,
        publishState: EventPublishState.SCHEDULED,
      },
    });
  }

  // A representative slice of communication templates — the full ~45-workflow
  // set from Phase 13 gets seeded when that phase's copy is finalized, not here.
  const templates = [
    { key: 'visitor.welcome.email', channel: 'EMAIL', subject: `You're welcome at ${c.name}`, body: 'Hi {{firstName}}, ...' },
    { key: 'visitor.welcome.sms', channel: 'SMS', subject: null, body: `Welcome to ${c.name}! Join our WhatsApp: {{whatsappLink}}` },
    { key: 'prayer.acknowledge.email', channel: 'EMAIL', subject: 'We received your prayer request', body: 'Hi {{firstName}}, we are praying with you...' },
    { key: 'giftaid.reminder.annual', channel: 'EMAIL', subject: 'Gift Aid declaration reminder', body: 'Hi {{firstName}}, please confirm your Gift Aid status...' },
  ] as const;

  for (const t of templates) {
    await prisma.communicationTemplate.upsert({
      where: { key: t.key },
      update: {},
      create: {
        key: t.key,
        channel: t.channel as any,
        subject: t.subject,
        body: t.body,
        isDefault: true,
      },
    });
  }

  // Birthday and anniversary wording, so it shows in Messages › templates to
  // edit. The wording uses this church's name and pastors (church-config).
  const celebrations = [
    [BIRTHDAY_GREETING_SMS, 'SMS'],
    [ANNIVERSARY_GREETING_SMS, 'SMS'],
    [BIRTHDAY_GREETING_WHATSAPP, 'WHATSAPP'],
    [ANNIVERSARY_GREETING_WHATSAPP, 'WHATSAPP'],
    [CHURCH_FAMILY_CELEBRATION_EMAIL, 'EMAIL'],
    [COMMUNITY_CELEBRATION_WHATSAPP, 'WHATSAPP'],
  ] as const;
  for (const [t, channel] of celebrations) {
    await prisma.communicationTemplate.upsert({
      where: { key: t.key },
      update: {},
      create: { key: t.key, channel: channel as any, subject: t.subject || null, body: t.body, isDefault: true },
    });
  }

  // Some early migrations carried church 1's wording (greeting templates
  // signed by its pastors) and its guest speakers' names. On any other
  // church's fresh database, take those out again: the built-in wording,
  // which comes from church-config, is used for sending instead.
  if (c.id !== 'carlisle') {
    await prisma.communicationTemplate.deleteMany({
      where: { isDefault: true, OR: [{ body: { contains: 'Carlisle' } }, { subject: { contains: 'Carlisle' } }] },
    });
    await prisma.speaker.deleteMany({ where: { sermons: { none: {} } } });
  }

  // Default appointment availability — configurable later in Settings → Appointments.
  const existingAvailability = await prisma.appointmentAvailability.findFirst();
  if (!existingAvailability) {
    await prisma.appointmentAvailability.create({
      data: {
        dayOfWeek: 2, // Tuesday
        startTime: '10:00',
        endTime: '16:00',
        slotDurationMinutes: 60,
        bufferMinutes: 15,
        maxPerDay: 4,
      },
    });
  }

  console.log('Seed complete:', { parish: parish.name, pastor: pastor.email });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
