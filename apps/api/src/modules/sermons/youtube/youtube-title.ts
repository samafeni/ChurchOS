// Turns the church's YouTube titles ("THE MYSTERY OF THE COVENANT HOME |
// 29TH NOV 2026 | RCCG CARLISLE PRAYER CHAPEL") into archive entries: a
// clean title, the date, the series and (where named) the speaker. Same
// rules as the one-off import of the archive (migration 20261203170000).

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'of', 'on', 'or', 'the', 'to', 'vs', 'with', 'is', 'not', 'no']);

export function parseTitleDate(title: string): Date | null {
  const t = title.toLowerCase();
  let m = t.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) return utcNoon(+m[3], +m[2], +m[1]);
  m = t.match(new RegExp(`(\\d{1,2})\\s*(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MON},?\\s*(\\d{4})`));
  if (m) return utcNoon(+m[3], MONTHS.indexOf(m[2]) + 1, +m[1]);
  m = t.match(new RegExp(`${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})`));
  if (m) return utcNoon(+m[3], MONTHS.indexOf(m[1]) + 1, +m[2]);
  return null;
}

function utcNoon(y: number, mo: number, d: number) {
  const date = new Date(Date.UTC(y, mo - 1, d, 12));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function seriesFor(title: string): string {
  const t = title.toLowerCase();
  if (t.includes('altar of prayer') || t.includes('rebroadcast')) return 'Altar of Prayer';
  if (t.includes('command your') || t.includes('command the morning')) return 'Command Your Day';
  if (t.includes('revival tent') || /praying in (the )?holy/.test(t)) return 'Revival Tent';
  if (['conference', 'crossover', 'carol', 'easter', "father's day", 'koinonia', 'christmas', 'youth takeover', 'love feast', 'annual thanksgiving', 'holy communion', 'deliverance'].some((k) => t.includes(k))) {
    return 'Special Services';
  }
  if (t.includes('acts of the apostles')) return 'Bible Study';
  return 'Sunday Services';
}

export function speakerFor(title: string): string | null {
  const t = title.toLowerCase();
  if (t.includes('samuel afeni') || t.includes('sam afeni')) return 'Pastor Samuel Afeni';
  if (t.includes('christabel afeni')) return 'Pastor Christabel Afeni';
  return null;
}

const DATEISH = new RegExp(
  `((sunday|saturday)\\s+)?(\\d{1,2}\\s*(st|nd|rd|th)?\\s*(of\\s+)?${MON},?\\s*(\\d{4})?|${MON}\\s+\\d{4}\\b|${MON}\\s+\\d{1,2}(st|nd|rd|th)?\\b,?\\s*(\\d{4})?|\\d{1,2}[-/]\\d{1,2}[-/]\\d{4}|\\b\\d{4}\\.?$)`,
  'gi',
);
const CHURCH = /(rccg\s+)?(carlisle prayer chapel|prayer chapel|kingdom life sanctuary|kls)(,?\s*rccg)?(,?\s*carlisle(,?\s*uk)?)?|\bcarlisle(,?\s*uk)?\b|\brccg\b/gi;
const NOISE =
  /^(\(?(sunday|second|first sunday|youth sunday|thanksgiving sunday|victorious sunday|last sunday)?\s*service(r)?\)?|sunday|revival tent|command the morning|command your (day|morning)|altar of prayer|live stream|new chapter|pastor.*|pst .*|dr\..*|happy new year.*|\.|uk)$/i;

function smartCase(s: string): string {
  const letters = s.replace(/[^a-z]/gi, '');
  const upper = s.replace(/[^A-Z]/g, '');
  if (!letters.length || upper.length / letters.length < 0.7) return s;
  return s
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i && SMALL.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
    .replace(/(?<=['’])S\b/g, 's');
}

export function cleanTitle(title: string, series: string): string {
  const raw = title.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}→]/gu, ' ');
  const keep: string[] = [];
  for (const part of raw.split(/\|\||\||\s–\s/)) {
    let q = part.replace(DATEISH, ' ').replace(CHURCH, ' ').replace(/\((sunday )?service\)/gi, ' ');
    q = q.replace(/\s{2,}/g, ' ').trim().replace(/^[\s,.\-–:|]+|[\s,.\-–:|]+$/g, '');
    q = q.replace(/^(altar of prayer|command your day|command your morning|command the morning)\s*[:\-–]?\s*/i, '').trim();
    q = q.replace(/^(sunday service|second service)\s*:?\s*/i, '').trim();
    if (!q || NOISE.test(q) || /^(3[- ]hours?\s+)?praying in (the )?holy (ghost|spirit)$/i.test(q)) continue;
    keep.push(smartCase(q.replace(/^[ .]+|[ .]+$/g, '')));
  }
  const name = keep.slice(0, 2).join(': ');
  if (name) return name.slice(0, 160);
  return series === 'Sunday Services' ? 'Sunday Service' : series === 'Revival Tent' ? 'Revival Tent: Praying in the Holy Spirit' : series;
}

/** Accepts a YouTube link or a bare 11-character id. */
export function youtubeIdFrom(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|live|shorts)\/)([\w-]{11})/);
  return m ? m[1] : null;
}
