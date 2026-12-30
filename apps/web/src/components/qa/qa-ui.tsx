import { Badge } from '@/components/ui';
import { formatDmy } from '@/lib/format';

export type RoundState = 'upcoming' | 'open' | 'overdue' | 'done' | 'late' | 'verified';

export interface QaServiceRow {
  id: string;
  kind: 'SUNDAY' | 'MIDWEEK' | 'EVENT' | 'NIGHT';
  name: string;
  startsAt: string;
  endsAt: string;
}

export const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });
export const dayLabel = (iso: string) =>
  `${new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'long' })} ${formatDmy(iso)}, ${hhmm(iso)}`;

const STATES: Record<RoundState, { label: string; tone: 'neutral' | 'navy' | 'green' | 'gold' | 'red' }> = {
  upcoming: { label: 'Not open yet', tone: 'neutral' },
  open: { label: 'Open now', tone: 'navy' },
  overdue: { label: 'Overdue', tone: 'red' },
  done: { label: 'Ready on time', tone: 'green' },
  late: { label: 'Done late', tone: 'gold' },
  verified: { label: 'Verified by QA', tone: 'green' },
};

export function StateBadge({ state }: { state: RoundState }) {
  const s = STATES[state];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export const roundLabel = (round: number) => (round === 0 ? 'Readiness' : `Check ${round + 1}`);

export type Anchor = 'START' | 'END';
/** Before, during or after the service, for grouping checks. */
export function phaseOf(c: { anchor?: Anchor; round: number; opensAt: string }, service: { startsAt: string }): 'Before the service' | 'During the service' | 'After the service' {
  if (c.anchor === 'END') return 'After the service';
  return c.round > 0 || new Date(c.opensAt) >= new Date(service.startsAt) ? 'During the service' : 'Before the service';
}
export const PHASES = ['Before the service', 'During the service', 'After the service'] as const;
