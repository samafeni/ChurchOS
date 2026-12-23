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
  const [queueCounts, setQueueCounts] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    (async () => {
      const [peopleGrowthData, givingData, pastoralData, prayer, testimonies, certificates, feedback] = await Promise.all([
        portalFetch<PeopleGrowthReport>('/reports/people-growth'),
        portalFetch<GivingReport>('/reports/giving'),
        portalFetch<PastoralReport>('/reports/pastoral'),
        portalFetch<unknown[]>('/prayer/requests?status=RECEIVED'),
        portalFetch<unknown[]>('/testimonies/admin?status=PENDING'),
        portalFetch<unknown[]>('/certificates?status=PENDING'),
        portalFetch<unknown[]>('/feedback?status=NEW'),
      ]);
      setPeopleGrowth(peopleGrowthData);
      setGiving(givingData);
      setPastoral(pastoralData);
      setQueueCounts({
        prayer: prayer.length,
        testimonies: testimonies.length,
        certificates: certificates.length,
        feedback: feedback.length,
      });
    })();
  }, [portalFetch]);

  if (!peopleGrowth || !giving || !pastoral || !queueCounts) {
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

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total Members" value={peopleGrowth.total} icon={<Users className="h-5 w-5" />} />
        <StatCard label="New (30 days)" value={peopleGrowth.newLast30Days} icon={<UserPlus className="h-5 w-5" />} tone="green" />
        <StatCard label="Giving This Month" value={formatCurrency(giving.totalThisMonth)} icon={<HandCoins className="h-5 w-5" />} tone="gold" />
        <StatCard
          label="At-Risk Members"
          value={pastoral.atRiskCount}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={pastoral.atRiskCount > 0 ? 'red' : 'neutral'}
        />
      </div>

      {peopleGrowth.groups && (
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
              <div className="col-span-full rounded-md border border-ink/10 px-4 py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                  <p className="text-sm font-semibold text-ink">
                    Singles <span className="font-normal text-ink-soft">(18 and over, recorded as single)</span>
                  </p>
                  <div className="flex gap-6 text-center">
                    {([
                      ['Total', peopleGrowth.groups.singles.total],
                      ['Male', peopleGrowth.groups.singles.male],
                      ['Female', peopleGrowth.groups.singles.female],
                    ] as const).map(([label, n]) => (
                      <div key={label}>
                        <p className="font-display text-2xl font-semibold text-ink">{n}</p>
                        <p className="text-xs text-ink-soft">{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {peopleGrowth.groups.notSpecified > 0 && (
              <p className="col-span-full text-xs text-ink-soft">
                {peopleGrowth.groups.notSpecified} {peopleGrowth.groups.notSpecified === 1 ? 'person has' : 'people have'} no male/female recorded.{' '}
                <Link href="/admin/teams" className="underline">Fix in Fellowships &amp; departments</Link>
              </p>
            )}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Awaiting your review</h2>
        </CardHeader>
        <CardBody className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {QUEUE_LINKS.map((queue) => {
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
    </Container>
  );
}
