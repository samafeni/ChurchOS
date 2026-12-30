// Scoring rules for the QA excellence ratings (all scores 1 to 5).

/** A percentage turned into a 1-5 score: 95%+ = 5, 85%+ = 4, 70%+ = 3, 50%+ = 2, else 1. */
export function band(ratio: number | null): number | null {
  if (ratio === null || !Number.isFinite(ratio)) return null;
  if (ratio >= 0.95) return 5;
  if (ratio >= 0.85) return 4;
  if (ratio >= 0.7) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}

/** Minutes late turned into a 1-5 score: on time (2 min) = 5, 5 = 4, 10 = 3, 20 = 2, more = 1. */
export function lateness(minutes: number | null): number | null {
  if (minutes === null || !Number.isFinite(minutes)) return null;
  if (minutes <= 2) return 5;
  if (minutes <= 5) return 4;
  if (minutes <= 10) return 3;
  if (minutes <= 20) return 2;
  return 1;
}

export const round1 = (n: number) => Math.round(n * 10) / 10;

export function mean(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  return v.length ? round1(v.reduce((a, b) => a + b, 0) / v.length) : null;
}

export function excellenceLabel(score: number | null): string {
  if (score === null) return 'Not rated yet';
  if (score >= 4.5) return 'Excellent';
  if (score >= 3.5) return 'Good';
  if (score >= 2.5) return 'Fair';
  return 'Needs improvement';
}

export const FEEDBACK_AREAS = ['welcome', 'worship', 'sound', 'cleanliness', 'timing'] as const;
export type FeedbackArea = (typeof FEEDBACK_AREAS)[number];
export const FEEDBACK_LABELS: Record<FeedbackArea, string> = {
  welcome: 'Welcome and seating',
  worship: 'Worship',
  sound: 'Sound and screens',
  cleanliness: 'Cleanliness and comfort',
  timing: 'Starting and finishing on time',
};

/** Which part of the congregation's feedback reflects a department's work, by its name. */
export function feedbackAreaFor(teamName: string): FeedbackArea | null {
  const n = teamName.toLowerCase();
  if (/praise|choir|worship|music/.test(n)) return 'worship';
  if (/media|sound|tech|av\b/.test(n)) return 'sound';
  if (/usher|greeter|protocol|hospitality|welcome/.test(n)) return 'welcome';
  if (/sanctuary|clean|facilit|sanitation/.test(n)) return 'cleanliness';
  return null;
}

export interface SegmentTiming {
  label: string;
  plannedMinutes: number;
  plannedStart: Date;
  startedAt: Date | null;
  actualMinutes: number | null;
  lateMinutes: number | null;
  overMinutes: number | null;
}

/** Planned vs actual for a running order. */
export function runningOrderTiming(
  serviceStart: Date,
  segments: { label: string; plannedMinutes: number; startedAt: Date | null }[],
  endedAt: Date | null,
): { segments: SegmentTiming[]; startDelay: number | null; plannedEnd: Date; endOverrun: number | null } {
  const MIN = 60_000;
  let t = serviceStart.getTime();
  const out: SegmentTiming[] = segments.map((s, i) => {
    const plannedStart = new Date(t);
    t += s.plannedMinutes * MIN;
    const next = segments[i + 1]?.startedAt ?? (i === segments.length - 1 ? endedAt : null);
    const actualMinutes = s.startedAt && next ? Math.round((next.getTime() - s.startedAt.getTime()) / MIN) : null;
    return {
      label: s.label,
      plannedMinutes: s.plannedMinutes,
      plannedStart,
      startedAt: s.startedAt,
      actualMinutes,
      lateMinutes: s.startedAt ? Math.round((s.startedAt.getTime() - plannedStart.getTime()) / MIN) : null,
      overMinutes: actualMinutes === null ? null : actualMinutes - s.plannedMinutes,
    };
  });
  const plannedEnd = new Date(t);
  return {
    segments: out,
    startDelay: out[0]?.lateMinutes ?? null,
    plannedEnd,
    endOverrun: endedAt ? Math.round((endedAt.getTime() - plannedEnd.getTime()) / MIN) : null,
  };
}
