import { MailService } from '../src/modules/mail/mail.service';

describe('Email copies (Person.copyEmailsTo)', () => {
  const realFetch = global.fetch;
  afterEach(() => (global.fetch = realFetch));

  it("copies every email to Pastor Sam's personal inbox", async () => {
    const sent: any[] = [];
    global.fetch = jest.fn(async (url: string, init: any) => {
      if (String(url).includes('oauth2')) return { ok: true, json: async () => ({ access_token: 't', expires_in: 3600 }) } as any;
      sent.push(JSON.parse(init.body).message);
      return { ok: true, status: 202 } as any;
    }) as any;
    const prisma: any = {
      person: { findFirst: jest.fn(async ({ where }: any) => (where.email.equals === 'pastor@rccgcarlisle.org' ? { copyEmailsTo: ['samuelafeni@gmail.com', 'PASTOR@rccgcarlisle.org'] } : null)) },
      emailLog: { create: jest.fn(async () => ({})) },
    };
    const cfg: any = { get: (k: string) => (k === 'graph' ? { tenantId: 't', clientId: 'c', clientSecret: 's', sender: 'hello@rccgcarlisle.org' } : k === 'graph.sender' ? 'hello@rccgcarlisle.org' : 'https://rccgcarlisle.org') };
    const mail = new MailService(cfg, prisma);
    await mail.send({ to: 'Pastor@rccgcarlisle.org', subject: 'Family thanksgiving today', body: 'List', templateKey: 't' });
    await mail.send({ to: 'someone@x.com', subject: 'Hi', body: 'b', templateKey: 't' });
    expect(sent[0].ccRecipients).toEqual([{ emailAddress: { address: 'samuelafeni@gmail.com' } }]);
    expect(sent[1].ccRecipients).toBeUndefined();
  });
});
