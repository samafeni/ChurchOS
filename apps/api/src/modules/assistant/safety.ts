// A safety net that runs before the AI: if a message suggests someone may be
// at risk, pastors are alerted at once and the person gets crisis numbers,
// whatever the AI goes on to say. Deliberately broad: a false alarm costs a
// pastor a minute; a miss could cost far more.
const RISK = [
  /\b(kill|end|hurt|harm)\s+(my\s*self|myself|me)\b/i,
  /\bsuicid/i,
  /\bself[-\s]?harm/i,
  /\b(want|wanna|going)\s+to\s+die\b/i,
  /\bno\s+(reason|point)\s+(to|in)\s+(live|living)\b/i,
  /\bcan'?t\s+go\s+on\b/i,
  /\boverdos/i,
  /\b(abus(e|ed|ing)|assault(ed)?|rap(e|ed))\b/i,
  /\b(beat(s|ing)?|hit(s|ting)?)\s+me\b/i,
  /\bnot\s+safe\s+(at\s+home|here)\b/i,
  /\bdomestic\s+(violence|abuse)\b/i,
];

export function looksLikeRisk(text: string): boolean {
  return RISK.some((r) => r.test(text));
}

export const CRISIS_MESSAGE = [
  "I'm really sorry you're going through this. You matter, and you don't have to face it alone.",
  "I've let our pastors know straight away, and someone will reach out to you personally.",
  '',
  'If you are in danger right now, please call *999*.',
  'You can talk to Samaritans any time, free: *116 123* (or text SHOUT to *85258*).',
].join('\n');
