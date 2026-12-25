'use client';

import { useCallback, useEffect, useState } from 'react';
import { Container, Card, CardBody, Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface ActivityRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  lastSignIn: string | null;
  lastActivity: string | null;
  daysQuiet: number | null;
  group: 'active' | 'quiet' | 'away' | 'never';
}

const GROUPS = [
  { key: 'away', label: 'Not seen 90+ days' },
  { key: 'quiet', label: 'Quiet 30 to 90 days' },
  { key: 'never', label: 'No activity yet' },
  { key: 'active', label: 'Active (30 days)' },
] as const;

const uk = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Never');

// Pastors' follow-up list: who has gone quiet, with last sign-in and last
// activity. Nothing is sent automatically.
function ActivityReport({ data }: { data: { counts: Record<string, number>; people: ActivityRow[] } }) {
  const [group, setGroup] = useState<(typeof GROUPS)[number]['key']>('away');
  const rows = data.people.filter((p) => p.group === group);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <button
            key={g.key}
            onClick={() => setGroup(g.key)}
            className={cn(
              'rounded-full border px-4 py-2 text-[15px] font-medium',
              group === g.key ? 'border-midnight bg-midnight text-ivory' : 'border-ivory-line bg-white text-midnight hover:border-brass',
            )}
          >
            {g.label} ({data.counts[g.key] ?? 0})
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-soft">Nobody in this group.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead className="text-ink-soft">
              <tr className="border-b border-ivory-line">
                <th className="py-2 pr-4 font-medium">Name</th>
                <th className="py-2 pr-4 font-medium">Last sign-in</th>
                <th className="py-2 pr-4 font-medium">Last activity</th>
                <th className="py-2 pr-4 font-medium">Contact</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-b border-ivory-line last:border-0">
                  <td className="py-2.5 pr-4 font-medium text-midnight">{p.firstName} {p.lastName}</td>
                  <td className="py-2.5 pr-4 text-ink">{uk(p.lastSignIn)}</td>
                  <td className="py-2.5 pr-4 text-ink">{uk(p.lastActivity)}{p.daysQuiet !== null ? ` (${p.daysQuiet} days)` : ''}</td>
                  <td className="py-2.5 pr-4 text-ink-soft">{p.phone ?? p.email}</td>
                  <td className="py-2.5 text-right">
                    <Link href={`/admin/people/${p.id}`} className="font-semibold text-navy hover:underline">Follow up</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

interface AttendanceDay { date: string; total: number; men: number; women: number; teens: number; children: number; services: { service: string; total: number }[] }
interface AttendanceData {
  meetings: number;
  latest: AttendanceDay | null;
  average4: number;
  average12: number;
  highest: { date: string; total: number } | null;
  makeUp12: { men: number; women: number; teens: number; children: number; unidentified?: number };
  newComers12: number;
  newConverts12: number;
  weeks: AttendanceDay[];
  monthly: { month: string; meetings: number; average: number; highest: number }[];
}

const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

// Weekly head-count: all services on a day added together.
function AttendanceReport({ data }: { data: AttendanceData }) {
  if (!data.meetings) {
    return (
      <p className="text-sm text-ink-soft">
        No attendance yet. Ushers and protocol enter it from <Link href="/portal/attendance" className="font-semibold text-navy underline">Church life › Attendance</Link>.
      </p>
    );
  }
  const max = Math.max(...data.weeks.map((w) => w.total), 1);
  const mk = { ...data.makeUp12, unidentified: data.makeUp12.unidentified ?? 0 };
  const mkTotal = mk.men + mk.women + mk.teens + mk.children + mk.unidentified || 1;
  const stat = (label: string, value: string, sub?: string) => (
    <div className="rounded-lg border border-ink/10 p-4">
      <p className="text-[13px] font-medium text-ink-soft">{label}</p>
      <p className="font-display text-[28px] font-semibold text-midnight">{value}</p>
      {sub && <p className="text-[13px] text-ink-soft">{sub}</p>}
    </div>
  );
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stat('Last meeting day', String(data.latest?.total ?? 0), data.latest ? `${uk(data.latest.date)} · ${data.latest.services.map((s) => `${s.service} ${s.total}`).join(', ')}` : undefined)}
        {stat('Average, last 4 weeks', String(data.average4))}
        {stat('Average, last 12 weeks', String(data.average12))}
        {stat('Highest', String(data.highest?.total ?? 0), data.highest ? uk(data.highest.date) : undefined)}
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-ink-soft">Each week (last {data.weeks.length} meeting days)</p>
        <div className="flex h-48 items-end gap-1 overflow-x-auto rounded-lg border border-ink/10 p-3" role="img" aria-label="Weekly attendance">
          {data.weeks.map((w) => (
            <div key={w.date} className="flex min-w-[18px] flex-1 flex-col items-center justify-end gap-1" title={`${uk(w.date)}: ${w.total}`}>
              <span className="text-[10px] text-ink-soft">{w.total}</span>
              <div className="w-full rounded-t bg-navy" style={{ height: `${Math.max(4, (w.total / max) * 130)}px` }} />
              <span className="text-[9px] text-ink-soft">{w.date.slice(8, 10)}/{w.date.slice(5, 7)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-medium text-ink-soft">Who comes (average, last 12 weeks)</p>
          <ul className="flex flex-col gap-2 text-sm text-ink">
            {(['men', 'women', 'children', 'teens', 'unidentified'] as const).filter((k) => k !== 'unidentified' || mk.unidentified > 0).map((k) => (
              <li key={k}>
                <div className="flex justify-between"><span className={k === 'unidentified' ? undefined : 'capitalize'}>{k === 'unidentified' ? 'Not identified' : k}</span><span>{mk[k]} ({Math.round((mk[k] / mkTotal) * 100)}%)</span></div>
                <div className="mt-1 h-2 rounded bg-ink/10"><div className="h-2 rounded bg-brass" style={{ width: `${(mk[k] / mkTotal) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-soft">Last 12 weeks: {data.newComers12} new comers · {data.newConverts12} new converts recorded</p>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium text-ink-soft">By month (average per meeting day)</p>
          <table className="w-full text-sm text-ink">
            <thead className="text-left text-[12px] uppercase tracking-wider text-ink-soft"><tr><th className="py-1">Month</th><th className="text-right">Days</th><th className="text-right">Average</th><th className="text-right">Highest</th></tr></thead>
            <tbody>
              {data.monthly.map((m) => (
                <tr key={m.month} className="border-t border-ink/10"><td className="py-1">{monthName(m.month)}</td><td className="text-right">{m.meetings}</td><td className="text-right font-semibold">{m.average}</td><td className="text-right">{m.highest}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-[13px] text-ink-soft">{data.meetings} meetings recorded. Enter new counts from <Link href="/portal/attendance" className="font-semibold text-navy underline">Church life › Attendance</Link>.</p>
    </div>
  );
}

const TABS = [
  { key: 'activity', label: "Who's gone quiet" },
  { key: 'attendance', label: 'Attendance' },
  { key: 'people-growth', label: 'People Growth' },
  { key: 'training', label: 'Training' },
  { key: 'giving', label: 'Giving' },
  { key: 'engagement', label: 'Engagement' },
  { key: 'events', label: 'Events' },
  { key: 'referrals', label: 'Invitations' },
  { key: 'pastoral', label: 'Pastoral' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

function GroupList({ rows, labelKey, currency }: { rows: Record<string, unknown>[]; labelKey: string; currency?: boolean }) {
  if (rows.length === 0) return <p className="text-sm text-ink-soft">No data.</p>;
  return (
    <ul className="flex flex-col gap-1 text-sm text-ink">
      {rows.map((row, i) => {
        const count = (row._count as number) ?? (row._sum as { amount?: number } | undefined)?.amount ?? 0;
        const value = currency ? formatCurrency(Number((row._sum as { amount?: number } | undefined)?.amount ?? row.total ?? 0)) : count;
        return (
          <li key={i}>
            {String(row[labelKey]).replace(/_/g, ' ')}: {value}
          </li>
        );
      })}
    </ul>
  );
}

export default function AdminReportsPage() {
  const { portalFetch } = usePortalApi();
  const [activeTab, setActiveTab] = useState<TabKey>('activity');
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setData(null);
    setError(null);
    try {
      const result = await portalFetch<Record<string, unknown>>(`/reports/${activeTab}`);
      setData(result);
    } catch {
      setError('You do not have permission to view this report.');
    }
  }, [portalFetch, activeTab]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Reports</h1>

      <div className="flex gap-1 overflow-x-auto border-b border-ink/10">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              // Reset data in the same batch as the tab switch — otherwise
              // there's a render where activeTab is the new tab but data is
              // still the previous tab's shape (nulling it only happens
              // inside the effect, which fires after that render), and the
              // per-tab JSX below reads fields the old shape doesn't have.
              setData(null);
              setActiveTab(tab.key);
            }}
            className={cn(
              'whitespace-nowrap rounded-t-md px-4 py-2 text-sm font-medium',
              activeTab === tab.key ? 'border-b-2 border-navy text-navy' : 'text-ink-soft hover:text-navy',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}

      {!data && !error ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading report" />
        </div>
      ) : data ? (
        <Card>
          <CardBody className="flex flex-col gap-6">
            {activeTab === 'activity' && <ActivityReport data={data as never} />}
            {activeTab === 'attendance' && <AttendanceReport data={data as never} />}

            {activeTab === 'people-growth' && (
              <>
                <p className="font-display text-xl font-semibold text-ink">{String(data.total)} total members</p>
                <p className="text-sm text-ink-soft">{String(data.newLast30Days)} new in the last 30 days</p>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                  <div><p className="mb-2 text-sm font-medium text-ink-soft">By Status</p><GroupList rows={data.byStatus as Record<string, unknown>[]} labelKey="status" /></div>
                  <div><p className="mb-2 text-sm font-medium text-ink-soft">By Lifecycle Stage</p><GroupList rows={data.byLifecycleStage as Record<string, unknown>[]} labelKey="lifecycleStage" /></div>
                  <div><p className="mb-2 text-sm font-medium text-ink-soft">By Pastoral Status</p><GroupList rows={data.byPastoralStatus as Record<string, unknown>[]} labelKey="pastoralStatus" /></div>
                </div>
              </>
            )}

            {activeTab === 'training' && (
              <>
                <p className="text-sm text-ink">
                  {String(data.totalEnrollments)} enrollments · {String(data.completedEnrollments)} completed ·{' '}
                  {(Number(data.completionRate) * 100).toFixed(0)}% completion rate · {String(data.abandoned)} abandoned (14+ days)
                </p>
                <div>
                  <p className="mb-2 text-sm font-medium text-ink-soft">By Course</p>
                  <ul className="flex flex-col gap-1 text-sm text-ink">
                    {(data.byCourse as { id: string; name: string; enrolled: number }[]).map((c) => (
                      <li key={c.id}>{c.name}: {c.enrolled} enrolled</li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {activeTab === 'giving' && (
              <>
                <p className="font-display text-xl font-semibold text-ink">{formatCurrency(Number(data.totalThisMonth))} this month</p>
                <p className="text-sm text-ink-soft">
                  {String(data.giftAidEligibleCount)} Gift Aid eligible members · {String(data.declarationCount)} declarations on file
                </p>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-sm font-medium text-ink-soft">By Category</p>
                    <ul className="flex flex-col gap-1 text-sm text-ink">
                      {(data.byCategory as { category: string; total: number }[]).map((c, i) => (
                        <li key={i}>{c.category.replace(/_/g, ' ')}: {formatCurrency(c.total)}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="mb-2 text-sm font-medium text-ink-soft">By Source</p>
                    <ul className="flex flex-col gap-1 text-sm text-ink">
                      {(data.bySource as { source: string; total: number }[]).map((s, i) => (
                        <li key={i}>{s.source.replace(/_/g, ' ')}: {formatCurrency(s.total)}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'engagement' && (
              <p className="text-sm text-ink">
                {String(data.activeSermonWatchers)} active sermon watchers · {String(data.totalBroadcasts)} broadcasts sent
              </p>
            )}

            {activeTab === 'events' && (
              <>
                <p className="text-sm text-ink">{String(data.total)} events · {String(data.totalRsvps)} total RSVPs</p>
                <div>
                  <p className="mb-2 text-sm font-medium text-ink-soft">By Type</p>
                  <GroupList rows={data.byType as Record<string, unknown>[]} labelKey="type" />
                </div>
              </>
            )}

            {activeTab === 'referrals' && (
              <>
                <p className="text-sm text-ink">{String(data.totalReferred)} people referred (all-time)</p>
                <div>
                  <p className="mb-2 text-sm font-medium text-ink-soft">Top Referrers</p>
                  <ul className="flex flex-col gap-1 text-sm text-ink">
                    {(data.topReferrers as { person: { id: string; firstName: string; lastName: string }; count: number }[]).map((r) => (
                      <li key={r.person.id}>{r.person.firstName} {r.person.lastName}: {r.count}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {activeTab === 'pastoral' && (
              <>
                <p className="text-sm text-ink">{String(data.atRiskCount)} members currently at-risk</p>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
                  <div><p className="mb-2 text-sm font-medium text-ink-soft">Prayer</p><GroupList rows={data.prayerByStatus as Record<string, unknown>[]} labelKey="status" /></div>
                  <div><p className="mb-2 text-sm font-medium text-ink-soft">Testimonies</p><GroupList rows={data.testimonyByStatus as Record<string, unknown>[]} labelKey="status" /></div>
                  <div><p className="mb-2 text-sm font-medium text-ink-soft">Feedback</p><GroupList rows={data.feedbackByStatus as Record<string, unknown>[]} labelKey="status" /></div>
                </div>
              </>
            )}
          </CardBody>
        </Card>
      ) : null}

      <div>
        <Button
          intent="secondary"
          onClick={() => portalFetch('/reports/monthly-pdf').then(() => alert('Monthly report data compiled — PDF rendering isn\'t built yet (needs a PDF library decision).'))}
        >
          Compile Monthly Report (SUPER_ADMIN)
        </Button>
      </div>
    </Container>
  );
}
