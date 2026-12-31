'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Award, ClipboardCheck, LayoutGrid, ListChecks, ListOrdered, QrCode, Timer, Wrench } from 'lucide-react';
import { Card, CardBody, Container, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { Anchor, dayLabel, hhmm, PHASES, phaseOf, QaServiceRow, RoundState, roundLabel, StateBadge } from './qa-ui';

interface MyCheck {
  checklistId: string;
  name: string;
  team: string | null;
  anchor?: Anchor;
  round: number;
  opensAt: string;
  dueAt: string;
  state: RoundState;
  items: number;
}
interface MyChecks {
  officer: boolean;
  canManage?: boolean;
  services: { service: QaServiceRow; past?: boolean; checks: MyCheck[] }[];
}

// Service checks: the head of each department fills in their readiness
// checklist before the service; QA officers see every list and the live board.
export function QaHome() {
  const { portalFetch } = usePortalApi();
  const [data, setData] = useState<MyChecks | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    portalFetch<MyChecks>('/qa/my').then(setData).catch(() => setError(true));
  }, [portalFetch]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Service checks</h1>
        <p className="mt-1 text-[15px] text-ink-soft">
          Checklists for each service. Heads of department fill in their own list before it&apos;s due; the Quality Assurance unit checks and follows up. After each service, the QA unit and pastors get the full report and each head of department gets their own.
        </p>
      </div>

      {data?.officer && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.services[0] && !data.services[0].past && <QuickLink href={`/portal/qa/board/${data.services[0].service.id}`} icon={LayoutGrid} label="Live board" sub={data.services[0].service.name} />}
          {data.services[0] && !data.services[0].past && <QuickLink href={`/portal/qa/running/${data.services[0].service.id}`} icon={Timer} label="Running order" sub="Tap as each part starts" />}
          <QuickLink href="/portal/qa/issues" icon={Wrench} label="Issues to fix" sub="From failed checks" />
          <QuickLink href="/portal/qa/scorecards" icon={Award} label="Excellence scorecards" sub="Monthly, by department" />
          {data.canManage && <QuickLink href="/portal/qa/checklists" icon={ListChecks} label="Checklists" sub="Items, times, repeats" />}
          <QuickLink href="/portal/qa/order" icon={ListOrdered} label="Order of service" sub="Parts, who takes them, send out" />
          <QuickLink href="/portal/qa/poster" icon={QrCode} label="QR posters" sub="Check-in and feedback" />
        </div>
      )}

      {data && !data.officer && data.services.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          <QuickLink href="/portal/qa/issues" icon={Wrench} label="Issues to fix" sub="For your department" />
          <QuickLink href="/portal/qa/scorecards" icon={Award} label="My department's scorecard" sub="Monthly excellence rating" />
        </div>
      )}
      {error && <p className="text-red-700">Could not load your checks. Please refresh.</p>}
      {!data && !error && <Spinner />}
      {data && !data.services.length && (
        <Card>
          <CardBody className="text-[15px] text-ink-soft">
            {data.officer ? 'No services in the next week.' : "You don't have any checklists to fill in. Heads of department see their department's checklist here before each service."}
          </CardBody>
        </Card>
      )}

      {data?.services.map(({ service, past, checks }, i) => (
        <div key={service.id} className="flex flex-col gap-3">
        {past && !data.services[i - 1]?.past && (
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Catch up after the service</h2>
            <p className="mt-1 text-[15px] text-ink-soft">Checks from the last 7 days that haven&apos;t been filled in yet. You can still do them now; they show as done late.</p>
          </div>
        )}
        <Card>
          <CardBody className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-ink">{service.name}</h2>
              <span className="text-[15px] text-ink-soft">{dayLabel(service.startsAt)}</span>
            </div>
            {PHASES.map((phase) => {
              const list = checks.filter((c) => phaseOf(c, service) === phase);
              if (!list.length) return null;
              return (
                <div key={phase}>
                  <h3 className="mt-2 text-[13px] font-semibold uppercase tracking-[0.12em] text-brass-dark">{phase}</h3>
                  <ul className="divide-y divide-ink/5">
                    {list.map((c) => (
                      <li key={`${c.checklistId}-${c.round}`}>
                        <Link href={`/portal/qa/check/${service.id}/${c.checklistId}?round=${c.round}`} className="flex flex-wrap items-center gap-3 py-3 hover:bg-ink/[.02]">
                          <ClipboardCheck className="h-5 w-5 shrink-0 text-navy" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium text-ink">
                              {c.name}
                              {c.round > 0 && <span className="text-ink-soft"> · {roundLabel(c.round)}</span>}
                            </span>
                            <span className="block text-sm text-ink-soft">
                              {c.team ? `${c.team} · ` : ''}opens {hhmm(c.opensAt)}, due {hhmm(c.dueAt)} · {c.items} items
                            </span>
                          </span>
                          {past && c.state === 'overdue' ? <span className="text-sm font-semibold text-navy">Fill in now</span> : <StateBadge state={c.state} />}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </CardBody>
        </Card>
        </div>
      ))}
    </Container>
  );
}

function QuickLink({ href, icon: Icon, label, sub }: { href: string; icon: typeof Wrench; label: string; sub: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 rounded-xl border border-ink/10 bg-white p-4 hover:border-navy/30">
      <Icon className="h-5 w-5 text-navy" aria-hidden />
      <span>
        <span className="block font-semibold text-ink">{label}</span>
        <span className="block text-sm text-ink-soft">{sub}</span>
      </span>
    </Link>
  );
}
