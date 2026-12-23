import { AssistantService } from '../src/modules/assistant/assistant.service';
import { WhatsAppService } from '../src/modules/assistant/whatsapp.service';
import { looksLikeRisk } from '../src/modules/assistant/safety';
import { isValidTwilioSignature, twilioSignature } from '../src/modules/assistant/twilio-signature';

describe('Twilio signature', () => {
  it('matches the example in Twilio docs', () => {
    const params = { CallSid: 'CA1234567890ABCDE', Caller: '+12349013030', Digits: '1234', From: '+12349013030', To: '+18005551212' };
    const url = 'https://mycompany.com/myapp.php?foo=1&bar=2';
    expect(twilioSignature('12345', url, params)).toBe('0/KCTR6DLpKmkAf8muzZqo1nDgQ=');
    expect(isValidTwilioSignature('12345', url, params, '0/KCTR6DLpKmkAf8muzZqo1nDgQ=')).toBe(true);
    expect(isValidTwilioSignature('12345', url, params, 'nope')).toBe(false);
    expect(isValidTwilioSignature('', url, params, undefined)).toBe(false);
  });
});

describe('safety net', () => {
  it.each(['I want to kill myself', 'thinking about suicide', 'my husband hits me', 'I am not safe at home', 'I just cant go on'])('flags "%s"', (t) => expect(looksLikeRisk(t)).toBe(true));
  it.each(['What time is service?', 'Can I book to see the pastor', 'kill the lights at 9', 'I hit my target this month'])('leaves "%s"', (t) => expect(looksLikeRisk(t)).toBe(false));
});

describe('WhatsApp split', () => {
  it('keeps short text whole and splits long text on line breaks', () => {
    expect(WhatsAppService.split('hello')).toEqual(['hello']);
    const long = Array.from({ length: 60 }, (_, i) => `Line ${i} ${'x'.repeat(40)}`).join('\n');
    const parts = WhatsAppService.split(long);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((p) => p.length <= 1500)).toBe(true);
    expect(parts.join('\n')).toBe(long);
  });
});

function harness(opts: { status?: string; noticeSentAt?: Date | null; claudeReplies?: any[]; dupe?: boolean } = {}) {
  const sent: string[] = [];
  const messages: any[] = [];
  const handovers: any[] = [];
  const convo = { id: 'c1', phone: '+447700900123', profileName: 'Ada', personId: null, status: opts.status ?? 'OPEN', noticeSentAt: opts.noticeSentAt ?? null };
  const prisma: any = {
    person: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    waConversation: {
      upsert: jest.fn(async () => convo),
      update: jest.fn(async ({ data }: any) => Object.assign(convo, data)),
      findUniqueOrThrow: jest.fn(async () => ({ ...convo, person: null })),
      findUnique: jest.fn(async () => ({ ...convo, messages: messages.map((m, i) => ({ id: String(i), ...m })) })),
    },
    waMessage: {
      create: jest.fn(async ({ data }: any) => {
        if (opts.dupe && data.author === 'USER') {
          const { Prisma } = jest.requireActual('@prisma/client');
          throw new Prisma.PrismaClientKnownRequestError('dupe', { code: 'P2002', clientVersion: 'x' });
        }
        messages.push(data);
        return data;
      }),
      count: jest.fn(async () => 1),
      findMany: jest.fn(async () => [...messages].reverse()),
    },
    waHandover: { create: jest.fn((a: any) => (handovers.push(a.data), a)) },
    $transaction: jest.fn(async (ops: any[]) => Promise.all(ops)),
  };
  const replies = [...(opts.claudeReplies ?? [{ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hello Ada! Services are at 10am.' }] }])];
  const claude: any = { isConfigured: true, create: jest.fn(async () => replies.shift()) };
  const whatsapp: any = { send: jest.fn(async (_to: string, t: string) => (sent.push(t), ['SM1'])) };
  const notifications: any = { superAdmins: jest.fn(async () => [{ id: 'a1', email: 'p@rccgcarlisle.org', firstName: 'Sam' }]), deliver: jest.fn() };
  const sms: any = { send: jest.fn(async () => true) };
  const appointments: any = {
    freeSlots: jest.fn(async () => [{ startsAt: '2026-12-08T10:00:00.000Z', label: 'Tuesday 8 December, 10:00am' }]),
    book: jest.fn(async () => ({ id: 'ap1', status: 'REQUESTED', scheduledAt: new Date('2026-12-08T10:00:00Z') })),
  };
  const config: any = { get: (k: string) => (k === 'frontendUrl' ? 'https://rccgcarlisle.org' : undefined) };
  const svc = new AssistantService(prisma, config, claude, whatsapp, notifications, sms, appointments, {} as any, {} as any, {} as any, {} as any);
  return { svc, sent, messages, handovers, claude, notifications, sms, appointments, convo };
}

const msg = (Body: string) => ({ From: 'whatsapp:+447700900123', Body, ProfileName: 'Ada', MessageSid: 'SMin1' });

describe('Pastor\'s Assistant', () => {
  it('answers with the AI and adds the privacy notice once', async () => {
    const h = harness();
    await h.svc.handleInbound(msg('What time is church?'));
    expect(h.sent[0]).toContain('Services are at 10am');
    expect(h.sent[0]).toContain('AI assistant');
    expect(h.sent[0]).toContain('Reply STOP');
    const h2 = harness({ noticeSentAt: new Date() });
    await h2.svc.handleInbound(msg('Thanks'));
    expect(h2.sent[0]).not.toContain('Reply STOP');
  });

  it('ignores a repeated webhook', async () => {
    const h = harness({ dupe: true });
    await h.svc.handleInbound(msg('hi'));
    expect(h.sent).toHaveLength(0);
    expect(h.claude.create).not.toHaveBeenCalled();
  });

  it('alerts pastors and sends crisis numbers before any AI', async () => {
    const h = harness();
    await h.svc.handleInbound(msg('I feel like I want to end myself'));
    expect(h.claude.create).not.toHaveBeenCalled();
    expect(h.handovers[0].reason).toBe('SAFEGUARDING');
    expect(h.sent[0]).toContain('116 123');
    expect(h.sent[0]).toContain('999');
    expect(h.notifications.deliver).toHaveBeenCalled();
    expect(h.convo.status).toBe('NEEDS_HUMAN');
  });

  it('STOP opts out and stays quiet afterwards', async () => {
    const h = harness();
    await h.svc.handleInbound(msg('STOP'));
    expect(h.convo.status).toBe('OPTED_OUT');
    expect(h.sent[0]).toContain('START');
    const h2 = harness({ status: 'OPTED_OUT' });
    await h2.svc.handleInbound(msg('hello?'));
    expect(h2.sent).toHaveLength(0);
  });

  it('stays quiet when staff have taken over, but tells staff', async () => {
    const h = harness({ status: 'HUMAN' });
    await h.svc.handleInbound(msg('Thanks pastor'));
    expect(h.sent).toHaveLength(0);
    expect(h.claude.create).not.toHaveBeenCalled();
    expect(h.notifications.deliver).toHaveBeenCalled();
  });

  it('uses tools: finds slots then holds an appointment', async () => {
    const h = harness({
      noticeSentAt: new Date(),
      claudeReplies: [
        { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'get_free_appointment_slots', input: {} }] },
        { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't2', name: 'request_appointment', input: { startsAt: '2026-12-08T10:00:00.000Z', mode: 'IN_PERSON', fullName: 'Ada Obi' } }] },
        { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Done! Held for Tuesday 8 December, 10:00am until Pastor Sam confirms.' }] },
      ],
    });
    await h.svc.handleInbound(msg('Book me in Tuesday 10am please, Ada Obi, in person'));
    expect(h.appointments.book).toHaveBeenCalledWith(expect.objectContaining({ guestPhone: '+447700900123', guestName: 'Ada Obi' }), 'WHATSAPP');
    expect(h.sent[0]).toContain('until Pastor Sam confirms');
    const saved = h.messages.find((m) => m.author === 'ASSISTANT');
    expect(saved.actions.map((a: any) => a.tool)).toEqual(['get_free_appointment_slots', 'request_appointment']);
  });

  it('hands over to a person when asked', async () => {
    const h = harness({
      noticeSentAt: new Date(),
      claudeReplies: [
        { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'hand_over_to_person', input: { reason: 'ASKED_FOR_PERSON', summary: 'Ada wants a call from Pastor Sam' } }] },
        { stop_reason: 'end_turn', content: [{ type: 'text', text: "I've let the office know." }] },
      ],
    });
    await h.svc.handleInbound(msg('Can I speak to a real person'));
    expect(h.handovers[0]).toMatchObject({ reason: 'ASKED_FOR_PERSON' });
    expect(h.convo.status).toBe('NEEDS_HUMAN');
  });

  it('falls back to a person if the AI fails', async () => {
    const h = harness({ noticeSentAt: new Date() });
    h.claude.create.mockRejectedValueOnce(new Error('Claude 529'));
    await h.svc.handleInbound(msg('hello'));
    expect(h.sent[0]).toContain('passed your message to the church office');
    expect(h.handovers[0].reason).toBe('OTHER');
  });

  it('shows the AI its own past actions so it never denies a real booking', async () => {
    const h = harness({ noticeSentAt: new Date() });
    h.messages.push(
      { author: 'USER', body: 'Book me Tuesday 2pm online, Samuel Ejeh' },
      { author: 'ASSISTANT', body: 'Done, held until Pastor Sam confirms.', actions: [{ tool: 'request_appointment', result: 'Held (status REQUESTED) for Tuesday 8 December, 2:00pm' }] },
    );
    await h.svc.handleInbound(msg('Thanks! Can I see the finance report?'));
    const sent = h.claude.create.mock.calls[0][1];
    const assistantTurn = sent.find((m: any) => m.role === 'assistant');
    expect(assistantTurn.content).toContain('[Actions you took in this reply: request_appointment → Held (status REQUESTED)');
  });

  it('website chat: replies on the page, never on WhatsApp', async () => {
    const h = harness();
    h.convo.phone = 'web-abcdefghijklmnop';
    const res = await h.svc.webChat('abcdefghijklmnop', 'What time is church?');
    expect(h.claude.create).toHaveBeenCalled();
    expect(res.messages.some((m: any) => m.body.includes('Services are at 10am'))).toBe(true);
  });

  it('website chat: asks for a mobile number before booking', async () => {
    const h = harness();
    const ctx = { conversationId: 'c1', phone: 'web-abcdefghijklmnop', personId: null };
    expect(await h.svc.runTool('request_appointment', { startsAt: '2026-12-08T10:00:00.000Z', mode: 'ONLINE', fullName: 'Ada Obi' }, ctx)).toContain('ask for their mobile number');
    expect(h.appointments.book).not.toHaveBeenCalled();
    await h.svc.runTool('request_appointment', { startsAt: '2026-12-08T10:00:00.000Z', mode: 'ONLINE', fullName: 'Ada Obi', phone: '07700 900123' }, ctx);
    expect(h.appointments.book).toHaveBeenCalledWith(expect.objectContaining({ guestPhone: '+447700900123' }), 'WEB');
  });

  it('saves contact details a visitor shares and links them to their record', async () => {
    const h = harness();
    (h as any).svc['prisma'].person.findFirst = jest.fn(async () => ({ id: 'p7' }));
    const updates: any[] = [];
    (h as any).svc['prisma'].waConversation.update = jest.fn(async ({ data }: any) => (updates.push(data), data));
    const ctx = { conversationId: 'c1', phone: 'web-abcdefghijklmnop', personId: null };
    const r = await h.svc.runTool('save_contact_details', { name: 'Ada', email: 'Ada@Example.com', phone: '07700 900123' }, ctx);
    expect(r).toContain('already on the church records');
    expect(updates[0]).toMatchObject({ contactName: 'Ada', contactEmail: 'ada@example.com', contactPhone: '+447700900123', personId: 'p7' });
    expect(await h.svc.runTool('save_contact_details', { email: 'nope' }, ctx)).toContain('Nothing saved');
  });

  it('switches WhatsApp service reminders on and off, keeping the portal setting in step', async () => {
    const h = harness();
    const prisma = (h as any).svc['prisma'];
    const convoUpdates: any[] = [];
    prisma.waConversation.update = jest.fn(async ({ data }: any) => (convoUpdates.push(data), data));
    prisma.person.findUnique = jest.fn(async () => ({ notificationPreferences: { SHARE_CELEBRATIONS: ['ON'] } }));
    prisma.person.update = jest.fn(async (a: any) => a);
    const ctx = { conversationId: 'c1', phone: '+447700900123', personId: 'p1' };

    expect(await h.svc.runTool('set_service_reminders', { on: true }, ctx)).toContain('Reminders on');
    expect(convoUpdates[0]).toEqual({ remindersOptIn: true });
    expect(prisma.person.update.mock.calls[0][0].data.notificationPreferences).toEqual({ SHARE_CELEBRATIONS: ['ON'], SERVICE_REMINDERS: ['WHATSAPP'] });

    expect(await h.svc.runTool('set_service_reminders', { on: false }, { ...ctx, personId: null })).toContain('Reminders off');
    expect(convoUpdates[1]).toEqual({ remindersOptIn: false });

    // The website chat can't send WhatsApp reminders: it points them there.
    expect(await h.svc.runTool('set_service_reminders', { on: true }, { conversationId: 'w1', phone: 'web-abcdefghijklmnop', personId: null })).toContain('Not done');
  });

  it('sensitive chats are for Super Admins only', async () => {
    const h = harness();
    const prisma = (h as any).svc['prisma'];
    prisma.waConversation.findMany = jest.fn(async (a: any) => a);
    const asAdmin = await h.svc.list('ALL', ['ADMIN']);
    expect((asAdmin as any).where.handovers).toEqual({ none: { reason: { in: ['SAFEGUARDING', 'COMPLAINT', 'MONEY'] } } });
    const asSuper = await h.svc.list('ALL', ['SUPER_ADMIN']);
    expect((asSuper as any).where.handovers).toBeUndefined();
    prisma.waConversation.findUnique = jest.fn(async () => ({ id: 'c1', lastInboundAt: new Date(), handovers: [{ reason: 'SAFEGUARDING' }], messages: [] }));
    await expect(h.svc.get('c1', ['ADMIN'])).rejects.toThrow('only Super Admins');
    await expect(h.svc.get('c1', ['SUPER_ADMIN'])).resolves.toBeTruthy();
  });

  it('the prompt asks gently, once, for contact details', () => {
    const h = harness();
    const p = h.svc.systemPrompt('x', 'web-abc');
    expect(p).toContain('ask once, lightly');
    expect(p).toContain('never make help depend on it');
  });

  it('website chat prompt tells the AI to ask for a phone', () => {
    const h = harness();
    expect(h.svc.systemPrompt('x', 'web-abc')).toContain('ask for their UK mobile number');
    expect(h.svc.systemPrompt('x', '+447700900123')).toContain("already known; don't ask");
  });

  it('the system prompt carries the church facts and rules', () => {
    const h = harness();
    const p = h.svc.systemPrompt('WhatsApp name: Ada.', '+447700900123');
    expect(p).toContain('Botcherby Community Centre');
    expect(p).toContain('30-99-50');
    expect(p).toContain('Samaritans 116 123');
    expect(p).toContain('https://rccgcarlisle.org/im-new');
    expect(p).toContain('King James Version');
    expect(p).toContain('prayer points');
  });
});
