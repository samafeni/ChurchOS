'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, UserPlus, HandCoins, AlertTriangle, HandHeart, MessageSquareText, Award, MessageCircle } from 'lucide-react';
import { Container, Card, CardHeader, CardBody, StatCard, Spinner, Badge } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatCurrency } from '@/lib/format';

interface PeopleGrowthReport {
  total: number;
  newLast30Days: number;
  groups?: { men: number; women: number; youths?: number; teens?: number; children: number; notSpecified: number; families: number; singles?: { total: number; male: number; female: number } };
}

interface GivingReport {
  totalThisMonth: number;
}

interface PastoralReport {
  atRiskCount: number;
}

// The four moderation queues (§11.2's "at a glance" panel) — each is just a
// count of items awaiting a decision, linking through to its own section.
const QUEUE_LINKS = [
  { key: 'prayer', label: 'Prayer requests', href: '/admin/prayer', icon: <HandHeart className="h-4 w-4" /> },
  { key: 'testimonies', label: 'Testimonies', href: '/admin/testimonies', icon: <MessageSquareText className="h-4 w-4" /> },
  { key: 'certificates', label: 'Certificates', href: '/admin/certificates', icon: <Award className="h-4 w-4" /> },
  { key: 'feedback', label: 'Feedback', href: '/admin/feedback', icon: <MessageCircle className="h-4 w-4" /> },
] as const;

export default function AdminDashboardPage() {
  const { portalFetch } = usePortalApi();
  const [peopleGrowth, setPeopleGrowth] = useState<PeopleGrowthReport | null>(null);
  const [giving, setGiving] = useState<GivingReport | null>(null);
  const [pastoral, setPastoral] = useState<PastoralReport | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [queueCounts, setQueueCounts] = useState<Record<string, number | null> | null>(null);

  useEffect(() => {
    (async () => {
      // Each part shows only to those allowed to see it (reports and pastoral care can be
      // Super Admins only: church-config superAdminsOnly), so a refused part is just left out.
      const safe = <T,>(p: Promise<T>) => p.catch(() => null);
      const [peopleGrowthData, givingData, pastoralData, prayer, testimonies, certificates, feedback] = await Promise.all([
        safe(portalFetch<PeopleGrowthReport>('/reports/people-growth')),
        safe(portalFetch<GivingReport>('/reports/giving')),
        safe(portalFetch<PastoralReport>('/reports/pastoral')),
        safe(portalFetch<unknown[]>('/prayer/requests?status=RECEIVED')),
        safe(portalFetch<unknown[]>('/testimonies/admin?status=PENDING')),
        safe(portalFetch<unknown[]>('/certificates?status=PENDING')),
        safe(portalFetch<unknown[]>('/feedback?status=NEW')),
      ]);
      setPeopleGrowth(peopleGrowthData);
      setGiving(givingData);
      setPastoral(pastoralData);
      setQueueCounts({
        prayer: prayer?.length ?? null,
        testimonies: testimonies?.length ?? null,
        certificates: certificates?.length ?? null,
        feedback: feedback?.length ?? null,
      });
      setLoaded(true);
    })();
  }, [portalFetch]);

  if (!loaded || !queueCounts) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading dashboard" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Admin Portal</h1>
        <p className="mt-1 text-sm text-ink-soft">Operational control centre.</p>
      </div>

      {(peopleGrowth || giving || pastoral) && (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {peopleGrowth && <StatCard label="Total Members" value={peopleGrowth.total} icon={<Users className="h-5 w-5" />} />}
        {peopleGrowth && <StatCard label="New (30 days)" value={peopleGrowth.newLast30Days} icon={<UserPlus className="h-5 w-5" />} tone="green" />}
        {giving && <StatCard label="Giving This Month" value={formatCurrency(giving.totalThisMonth)} icon={<HandCoins className="h-5 w-5" />} tone="gold" />}
        {pastoral && (
          <StatCard
            label="At-Risk Members"
            value={pastoral.atRiskCount}
            icon={<AlertTriangle className="h-5 w-5" />}
            tone={pastoral.atRiskCount > 0 ? 'red' : 'neutral'}
          />
        )}
      </div>
      )}
      {!peopleGrowth && !pastoral && (
        <p className="text-sm text-ink-soft">Reports and pastoral care are kept for the pastors (Super Admins). Use the menu for the parts of the church you look after.</p>
      )}

      {peopleGrowth?.groups && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-lg font-semibold text-ink">Our church family</h2>
            <p className="text-sm text-ink-soft">Including children in households, from date of birth: children under 13, teens 13–17, youths 18–25, men and women 26+.</p>
          </CardHeader>
          <CardBody className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {([
              ['Men', peopleGrowth.groups.men],
              ['Women', peopleGrowth.groups.women],
              ['Youths', peopleGrowth.groups.youths ?? 0],
              ['Teens', peopleGrowth.groups.teens ?? 0],
              ['Children', peopleGrowth.groups.children],
              ['Families', peopleGrowth.groups.families],
            ] as const).map(([label, n]) => (
              <div key={label} className="rounded-md border border-ink/10 px-3 py-4 text-center">
                <p className="font-display text-3xl font-semibold text-ink">{n}</p>
                <p className="text-sm text-ink-soft">{label}</p>
              </div>
            ))}
            {peopleGrowth.groups.singles && (
              <div className="col-span-full mt-2 flex flex-col gap-3 border-t border-ink/10 pt-5">
                <p className="text-[15px] font-semibold text-ink">
                  Singles <span className="font-normal text-ink-soft">(adults 18 and over who are single)</span>
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {([
                    ['All singles', peopleGrowth.groups.singles.total],
                    ['Single men', peopleGrowth.groups.singles.male],
                    ['Single women', peopleGrowth.groups.singles.female],
                  ] as const).map(([label, n]) => (
                    <div key={label} className="rounded-md border border-ink/10 px-3 py-4 text-center">
                      <p className="font-display text-3xl font-semibold text-ink">{n}</p>
                      <p className="text-sm text-ink-soft">{label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {peopleGrowth.groups.notSpecified > 0 && (
              <p className="col-span-full text-xs text-ink-soft">
                {peopleGrowth.groups.notSpecified} {peopleGrowth.groups.notSpecified === 1 ? 'person has' : 'people have'} no male/female recorded.{' '}
                <Link href="/admin/fellowships" className="underline">Fix in Fellowship</Link>
              </p>
            )}
          </CardBody>
        </Card>
      )}

      {QUEUE_LINKS.some((q) => queueCounts[q.key] !== null) && (
      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Awaiting your review</h2>
        </CardHeader>
        <CardBody className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {QUEUE_LINKS.filter((q) => queueCounts[q.key] !== null).map((queue) => {
            const count = queueCounts[queue.key] ?? 0;
            return (
              <Link
                key={queue.key}
                href={queue.href}
                className="flex flex-col items-center gap-2 rounded-md border border-ink/10 px-3 py-4 text-center hover:border-navy-200 hover:bg-navy-50"
              >
                <div className="flex items-center gap-1.5 text-ink-soft">
                  {queue.icon}
                  <span className="text-sm">{queue.label}</span>
                </div>
                <Badge tone={count > 0 ? 'gold' : 'neutral'}>{count} pending</Badge>
              </Link>
            );
          })}
        </CardBody>
      </Card>
      )}
    </Container>
  );
}
