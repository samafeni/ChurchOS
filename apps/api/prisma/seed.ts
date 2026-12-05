import { PrismaClient, RoleName, EventType, EventFormat, EventPublishState } from '@prisma/client';
import { randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const parish = await prisma.parish.upsert({
    where: { id: 'rccg-carlisle' },
    update: {},
    create: {
      id: 'rccg-carlisle',
      name: 'RCCG Carlisle Prayer Chapel',
      isActive: true,
    },
  });

  await prisma.parishSettings.upsert({
    where: { parishId: parish.id },
    update: {},
    create: {
      parishId: parish.id,
      legalName: 'RCCG Carlisle Prayer Chapel',
      charityNumber: '1217433',
      tagline: '...a church for all people',
      address: 'Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE',
      serviceTimesJson: {
        solemnService: { start: '10:00', end: '11:00' },
        sundaySchool: { start: '11:00', end: '11:30' },
        celebrationService: { start: '11:00', end: '13:00' },
        wednesdayMidweek: { start: '19:00', end: '20:00', format: 'ONLINE' },
      },
      brandColorsJson: {
        navy: '#1A237E',
        green: '#2E7D32',
        red: '#C62828',
        gold: '#F9A825',
      },
      socialLinksJson: {
        handle: '@rccgcarlisle',
        platforms: ['youtube', 'facebook', 'instagram', 'tiktok'],
      },
      bankAccountName: 'RCCG CARLISLE PRAYER CHAPEL',
      bankAccountNumber: '25284962',
      bankSortCode: '30-99-50',
      whatsappCommunityLink: 'https://chat.whatsapp.com/EvqeSAnlJ6mCsoXNFLmHEj',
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
    where: { email: 'pastor@rccgcarlisle.org' },
    update: {},
    create: {
      parishId: parish.id,
      memberNumber: 'RCCG-CPC-0001',
      firstName: 'Samuel',
      lastName: 'Afeni',
      email: 'pastor@rccgcarlisle.org',
      status: 'LEADER',
      lifecycleStage: 'LEADER',
      pastoralStatus: 'ENGAGED',
      referralCode: 'RCCG-CPC-REF-0001',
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

  // Recurring services — auto-created per spec §6.6.
  const now = new Date();
  const nextSunday = new Date(now);
  nextSunday.setDate(now.getDate() + ((7 - now.getDay()) % 7 || 7));
  nextSunday.setHours(11, 0, 0, 0);

  await prisma.event.upsert({
    where: { id: 'recurring-sunday-worship' },
    update: {},
    create: {
      id: 'recurring-sunday-worship',
      parishId: parish.id,
      title: 'Celebration Service',
      description: 'Joyful, vibrant praise, prayer and preaching for the whole family. Sunday School runs from 11:00 to 11:30.',
      type: EventType.SUNDAY,
      format: EventFormat.HYBRID,
      startsAt: nextSunday,
      endsAt: new Date(nextSunday.getTime() + 120 * 60 * 1000),
      venue: 'Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE',
      isRecurring: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SU',
      publishState: EventPublishState.SCHEDULED,
    },
  });

  const solemnStart = new Date(nextSunday.getTime() - 60 * 60 * 1000);
  await prisma.event.upsert({
    where: { id: 'recurring-sunday-solemn' },
    update: {},
    create: {
      id: 'recurring-sunday-solemn',
      parishId: parish.id,
      title: 'Solemn Service',
      description: 'A quiet, reverent hour of worship, hymns and the Word, followed by coffee and fellowship.',
      type: EventType.SUNDAY,
      format: EventFormat.IN_PERSON,
      startsAt: solemnStart,
      endsAt: nextSunday,
      venue: 'Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE',
      isRecurring: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=SU',
      publishState: EventPublishState.SCHEDULED,
    },
  });

  const nextWednesday = new Date(now);
  nextWednesday.setDate(now.getDate() + ((7 - now.getDay() + 3) % 7 || 7));
  nextWednesday.setHours(19, 0, 0, 0);

  await prisma.event.upsert({
    where: { id: 'recurring-wednesday-midweek' },
    update: {},
    create: {
      id: 'recurring-wednesday-midweek',
      parishId: parish.id,
      title: 'Wednesday Midweek',
      type: EventType.MIDWEEK,
      format: EventFormat.ONLINE,
      startsAt: nextWednesday,
      endsAt: new Date(nextWednesday.getTime() + 60 * 60 * 1000),
      onlineJoinLink: null, // populated per-occurrence by the Events module
      isRecurring: true,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=WE',
      publishState: EventPublishState.SCHEDULED,
    },
  });

  // A representative slice of communication templates — the full ~45-workflow
  // set from Phase 13 gets seeded when that phase's copy is finalized, not here.
  const templates = [
    { key: 'visitor.welcome.email', channel: 'EMAIL', subject: "You're welcome at RCCG Carlisle Prayer Chapel", body: 'Hi {{firstName}}, ...' },
    { key: 'visitor.welcome.sms', channel: 'SMS', subject: null, body: 'Welcome to RCCG Carlisle Prayer Chapel! Join our WhatsApp: {{whatsappLink}}' },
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
