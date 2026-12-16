import { church } from '@churchos/church-config';
// Every email is written as plain text (templates admins can edit, and
// messages typed by staff) and turned into a branded email in the
// church's own name (church-config) here. All text is escaped, so nothing a person types can
// add HTML. A web address on its own line becomes a button with a short
// label, so long links (with their sign-in codes) are never shown.

// The church's own email colours (church-config); Carlisle's are navy and gold.
const NAVY = church.emailColours.navy;
const GOLD = church.emailColours.gold;
const INK = church.emailColours.ink;
const PAPER = church.emailColours.paper;

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// What a button says, from where its link goes.
const LABELS: [RegExp, string][] = [
  [/\/set-password|\/reset-password|\/setup/i, 'Set my password'],
  [/whatsapp/i, 'WhatsApp community'],
  [/\/confirm-email/i, 'Confirm my new email'],
  [/\/join-household/i, 'Join the household'],
  [/\/portal\/certificates/i, 'View my certificate'],
  [/\/portal\/training/i, 'Open my training'],
  [/testimony/i, 'Share my testimony'],
  [/\/prayer\/update|\/portal\/prayer/i, 'Update my prayer request'],
  [/\/portal\/give|\/give/i, 'How to give'],
  [/\/portal\/settings/i, 'My settings'],
  [/\/events/i, 'See the events'],
  [/\/watch|\/sermons/i, 'Watch'],
  [/\/appointments|\.ics/i, 'View my appointment'],
  [/\/login/i, 'Sign in'],
  [/\/admin/i, 'Open in admin'],
  [/\/portal/i, 'Open my portal'],
];
export function buttonLabel(url: string): string {
  return LABELS.find(([re]) => re.test(url))?.[1] ?? 'Open';
}

const URL_ONLY = /^\s*(https?:\/\/\S+)\s*$/;
const URL_INLINE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

function button(url: string): string {
  const href = escape(url);
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 18px"><tr><td style="border-radius:10px;background:${NAVY}">
<a href="${href}" style="display:inline-block;padding:13px 26px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:10px">${escape(buttonLabel(url))}</a>
</td></tr></table>`;
}

// A link in the middle of a sentence: show a short label, not the address.
function inlineLinks(escapedLine: string): string {
  return escapedLine.replace(URL_INLINE, (url) => {
    const raw = url.replace(/&amp;/g, '&');
    const short = raw.replace(/^https?:\/\//, '').replace(/^www\./, '');
    const label = /^[a-z0-9.-]+\/?$/i.test(short) ? short.replace(/\/$/, '') : buttonLabel(raw);
    return `<a href="${url}" style="color:${NAVY};font-weight:bold">${label}</a>`;
  });
}

export function renderEmailHtml(subject: string, text: string, siteUrl: string): string {
  const blocks: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push(`<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${INK}">${para.map((l) => inlineLinks(escape(l))).join('<br>')}</p>`);
    para = [];
  };
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const only = URL_ONLY.exec(line);
    if (only) {
      // The sentence before a button often ends "here:" — drop the colon.
      if (para.length) para[para.length - 1] = para[para.length - 1].replace(/:\s*$/, '.');
      flush();
      blocks.push(button(only[1]));
    } else if (!line.trim()) flush();
    else para.push(line);
  }
  flush();

  const site = siteUrl.replace(/\/$/, '');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background:${PAPER}">
<div style="display:none;max-height:0;overflow:hidden">${escape(text.split('\n').find((l) => l.trim() && !URL_ONLY.test(l)) ?? subject).slice(0, 120)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${PAPER}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${NAVY};padding:22px 28px">
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
<td style="padding-right:14px"><img src="${escape(site)}/images/rccg-logo.png" width="44" height="44" alt="RCCG" style="display:block;border:0;border-radius:50%;background:#ffffff"></td>
<td style="font-family:Georgia,'Times New Roman',serif;letter-spacing:3px;line-height:1.25">
<div style="font-size:17px;color:#ffffff;font-weight:bold">${escape(church.menuLines[0].toUpperCase())}</div>
<div style="font-size:13px;color:${GOLD}">${escape(church.menuLines[1].toUpperCase())}</div></td></tr></table>
</td></tr>
<tr><td style="height:4px;background:${GOLD};line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td style="padding:30px 28px 14px;font-family:Arial,Helvetica,sans-serif">
${blocks.join('\n')}
</td></tr>
<tr><td style="padding:18px 28px 26px;border-top:1px solid #EEE7D6;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#6B7080">
<strong style="color:${NAVY}">${escape(church.name)}</strong><br>
${escape(church.addressLine)}<br>
Sundays: ${escape(church.sundayServices.join(' · '))}<br>
<a href="${escape(site)}" style="color:${NAVY}">Website</a> &nbsp;·&nbsp; <a href="mailto:${escape(church.email)}" style="color:${NAVY}">${escape(church.email)}</a><br>
<span style="color:#9A9EAA">A parish of The Redeemed Christian Church of God · Registered charity ${escape(church.charityNumber)}</span>
</td></tr>
</table></td></tr></table>
</body></html>`;
}
