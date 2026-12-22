'use client';

import { useCallback, useEffect, useState } from 'react';
import { Container, Card, Button, Avatar, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { cn } from '@/lib/utils';

interface LeaderboardEntry {
  person: { id: string; firstName: string; lastName: string };
  count: number;
}

export default function AdminReferralsPage() {
  const { portalFetch } = usePortalApi();
  const [period, setPeriod] = useState<'month' | 'all'>('all');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null);

  const load = useCallback(async () => {
    const data = await portalFetch<LeaderboardEntry[]>(`/referrals/leaderboard?period=${period}`);
    setLeaderboard(data);
  }, [portalFetch, period]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Invitations: who has invited the most</h1>
        <div className="flex gap-2">
          <Button intent={period === 'month' ? 'primary' : 'secondary'} size="sm" onClick={() => setPeriod('month')}>
            This Month
          </Button>
          <Button intent={period === 'all' ? 'primary' : 'secondary'} size="sm" onClick={() => setPeriod('all')}>
            All Time
          </Button>
        </div>
      </div>

      {!leaderboard ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading leaderboard" />
        </div>
      ) : leaderboard.length === 0 ? (
        <EmptyState title="No referrals yet" description="Nobody has referred a new member in this period." />
      ) : (
        <Card className="overflow-hidden">
          <ul>
            {leaderboard.map((entry, index) => (
              <li
                key={entry.person.id}
                className={cn('flex items-center gap-4 border-b border-ink/5 p-4 last:border-0', index === 0 && 'bg-gold-50')}
              >
                <span className="w-6 text-center font-display font-semibold text-ink-soft">{index + 1}</span>
                <Avatar firstName={entry.person.firstName} lastName={entry.person.lastName} size="sm" />
                <span className="flex-1 font-medium text-ink">{entry.person.firstName} {entry.person.lastName}</span>
                <span className="font-display font-semibold text-navy">{entry.count} referred</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Container>
  );
}
