import { MailService } from '../src/modules/mail/mail.service';

describe('message placeholders', () => {
  const t = 'Hi {{firstName}},\n\nJoin our WhatsApp community: {{whatsappLink}}\n\nGive: {{givingLink}}';

  it('leaves out a line whose link the church does not have', () => {
    expect(MailService.render(t, { firstName: 'Sam', whatsappLink: '', givingLink: 'https://x/give' })).toBe('Hi Sam,\n\nGive: https://x/give');
  });

  it('keeps the line when the link is set', () => {
    expect(MailService.render(t, { firstName: 'Sam', whatsappLink: 'https://chat', givingLink: 'g' })).toContain('WhatsApp community: https://chat');
  });
});
