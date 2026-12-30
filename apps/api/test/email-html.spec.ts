import { buttonLabel, renderEmailHtml } from '../src/modules/mail/email-html';
import { carlisleOnly, limelightOnly } from './church-only';

describe('branded emails', () => {
  const site = 'https://ca-churchos-web.example.io';
  const html = renderEmailHtml(
    'Set up your account',
    'Hi Ada,\n\nTo choose your password, use this link:\nhttps://ca-churchos-web.example.io/reset-password?token=abc.def.ghi&x=1\n\nJoin us: https://chat.whatsapp.com/LONGCODE123\n\n<script>alert(1)</script>',
    site,
  );

  it('turns a link on its own line into a short button, never showing the long address', () => {
    expect(html).toContain('>Set my password</a>');
    expect(html).not.toContain('>https://ca-churchos-web.example.io/reset-password');
    expect(html).toContain('href="https://ca-churchos-web.example.io/reset-password?token=abc.def.ghi&amp;x=1"');
    expect(html).toContain('use this link.');
  });

  it('shortens links inside sentences', () => {
    expect(html).toContain('>WhatsApp community</a>');
  });

  it('escapes anything typed, so no HTML can be added', () => {
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  carlisleOnly('carries the church branding', () => {
    expect(html).toContain('RCCG CARLISLE');
    expect(html).toContain(`${site}/images/rccg-logo.png`);
    expect(html).toContain('Registered charity 1217433');
  });

  limelightOnly('carries the Limelight branding', () => {
    expect(html).toContain('RCCG The Limelight Church Manchester');
    expect(html).toContain('Registered charity 1213328');
    expect(html).not.toContain('Carlisle');
  });

  it('labels each kind of link', () => {
    expect(buttonLabel('https://x/join-household?token=1')).toBe('Join the household');
    expect(buttonLabel('https://x/prayer/update?token=1')).toBe('Update my prayer request');
    expect(buttonLabel('https://x/portal/testimony?prayer=1')).toBe('Share my testimony');
  });
});
