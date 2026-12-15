import { church } from '@churchos/church-config';
// The words of every automatic follow-up message, in one place so the
// pastors can review and change them. {{firstName}} is filled in per person.
// Each message has an email/portal version and a short text-message version.

export interface FollowUpText {
  subject: string;
  body: string;
  sms: string;
}

const SIGN = church.pastors.together;

// ---- Weekly care messages for new members (first 12 Saturdays) ----------

const WEEKLY: { subject: string; line: string }[] = [
  { subject: 'We loved having you with us', line: 'It was a joy to welcome you. We are so glad God brought you our way, and we are already praying for you and your family.' },
  { subject: 'See you on Sunday?', line: 'Just a short note to say we are thinking of you. Sunday is a great day to meet the family again: worship, the Word and a warm welcome.' },
  { subject: 'You belong here', line: 'Church is not a building but a family, and you are part of it. If there is anything you would like prayer for, simply reply to this message.' },
  { subject: 'A word for your week', line: '"The Lord bless you and keep you; the Lord make His face shine upon you" (Numbers 6:24-25). We are praying this over you this week.' },
  { subject: 'How are you doing?', line: 'We would love to hear how you are settling in. If you have any questions about the church, just reply and one of us will get back to you.' },
  { subject: 'There is a place for you', line: 'As you settle in, think about where you would like to serve. There are ministry teams for every gift, from welcome to music to children.' },
  { subject: 'We are praying for you', line: 'You are on our hearts this week. Whatever you are facing, you are not alone; we are standing with you in prayer.' },
  { subject: 'Join us this Sunday', line: 'We look forward to worshipping with you this Sunday. Bring a friend if you can; there is always room for one more.' },
  { subject: 'Growing together', line: `Faith grows best in good company. ${church.midweekLine} is a lovely way to go deeper during the week.` },
  { subject: 'Thank you for being part of the family', line: 'Thank you for worshipping with us. It means a lot to see you, and we are grateful to God for you.' },
  { subject: 'Is there anything we can pray about?', line: 'If anything is weighing on you, you can send a prayer request at any time from your member portal or by replying here.' },
  { subject: 'Three months with us', line: 'It has been about three months since you first joined us. Thank you for walking with us; we are excited about all God has for you here.' },
];

export function weeklyMessage(week: number, sundays: string): FollowUpText {
  const m = WEEKLY[(week - 1) % WEEKLY.length];
  return {
    subject: m.subject,
    body: `${m.line}\n\nSundays: ${sundays}, ${church.addressLine}.\n\nWith love,\n${SIGN}`,
    sms: `Hi {{firstName}}, ${m.line} See you Sunday! - ${church.pastors.textSignOff}, ${church.shortName}`,
  };
}

// ---- The growth path: Foundation Class → Baptism → Workers in Training ---

export type GrowthStep = 'FOUNDATION_CLASS' | 'BAPTISM' | 'WORKERS_IN_TRAINING';

const STEP_WORDS: Record<GrowthStep, { name: string; why: string; nextFrom?: string }> = {
  FOUNDATION_CLASS: {
    name: 'Foundation Class',
    why: 'Foundation Class is where every member starts: a short course on the basics of our faith and what it means to belong to this church family.',
  },
  BAPTISM: {
    name: 'Baptism Class',
    why: 'Water baptism is a beautiful next step of obedience and testimony. The Baptism Class explains what baptism means and prepares you for the day.',
    nextFrom: 'Well done on completing Foundation Class!',
  },
  WORKERS_IN_TRAINING: {
    name: 'Workers in Training',
    why: 'Workers in Training prepares you to serve in one of our ministry teams, using the gifts God has given you to bless others.',
    nextFrom: 'Congratulations on your baptism!',
  },
};

export function growthInvite(step: GrowthStep, nudge: number, link: string, courseAvailable: boolean): FollowUpText {
  const w = STEP_WORDS[step];
  const opener = nudge === 1 && w.nextFrom ? `${w.nextFrom} ` : nudge === 1 ? '' : 'A gentle reminder: ';
  const how = courseAvailable ? `You can start it online, at your own pace, here:\n${link}` : `Reply to this message and we will let you know when the next one starts.`;
  return {
    subject: nudge === 1 ? `Your next step: ${w.name}` : `Have you started ${w.name}?`,
    body: `${opener}${w.why}\n\n${how}\n\nWith love,\n${SIGN}`,
    sms: `Hi {{firstName}}, ${opener}your next step at ${church.shortName} is ${w.name}. ${courseAvailable ? `Start here: ${link}` : 'Reply to the pastors to join the next one.'}`,
  };
}

export function growthResume(step: GrowthStep, link: string): FollowUpText {
  const w = STEP_WORDS[step];
  return {
    subject: `Pick up ${w.name} where you left off`,
    body: `We noticed you started ${w.name} but haven't been back for a while. Life gets busy! It is all saved, so you can carry on from where you stopped:\n${link}\n\nWith love,\n${SIGN}`,
    sms: `Hi {{firstName}}, you're part-way through ${w.name}. Carry on where you left off: ${link} - ${church.shortName}`,
  };
}

// ---- Prayer requests ---------------------------------------------------

export function prayerCheckIn(category: string, link: string): FollowUpText {
  return {
    subject: 'How is your prayer request going?',
    body: `We are still praying with you about the request you shared with us (${category.toLowerCase()}).\n\nHow are things now? Please let us know with one click: still praying, there is news, or God has answered:\n${link}\n\nWith love,\n${SIGN}`,
    sms: `Hi {{firstName}}, we're still praying about your ${category.toLowerCase()} request. Has anything changed? Let us know: ${link} - ${church.shortName}`,
  };
}

export function testimonyInvite(nudge: number, link: string): FollowUpText {
  return {
    subject: nudge === 1 ? 'Praise God! Would you share your testimony?' : 'Your testimony could encourage someone',
    body: `${nudge === 1 ? 'We are rejoicing with you that God answered your prayer!' : 'We are still celebrating your answered prayer.'} Your story could be exactly what someone else needs to hear.\n\nWould you share your testimony? It only takes a few minutes, and you can share it anonymously if you prefer:\n${link}\n\nWith love,\n${SIGN}`,
    sms: `Hi {{firstName}}, praise God for your answered prayer! Would you share your testimony to encourage others? ${link} - ${church.shortName}`,
  };
}
