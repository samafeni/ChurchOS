'use client';

import { useCallback, useEffect, useState } from 'react';
import { Container, Card, CardHeader, CardBody, Select, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';

type FeedbackStatus = 'NEW' | 'READ' | 'ACTIONED' | 'NOTED';

interface FeedbackRow {
  id: string;
  type: string;
  content: string;
  status: FeedbackStatus;
  sentiment: string | null;
  isAnonymous: boolean;
  guestName: string | null;
  guestEmail: string | null;
  createdAt: string;
  person: { id: string; firstName: string; lastName: string } | null;
}

interface AnalyticsGroup {
  _count: number;
  [key: string]: unknown;
}

interface Analytics {
  byType: AnalyticsGroup[];
  byStatus: AnalyticsGroup[];
  bySentiment: AnalyticsGroup[];
}

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'NEW', label: 'New' },
  { value: 'READ', label: 'Read' },
  { value: 'ACTIONED', label: 'Actioned' },
  { value: 'NOTED', label: 'Noted' },
];

const STATUS_OPTIONS = STATUS_FILTER_OPTIONS.slice(1);

const STATUS_TONE: Record<FeedbackStatus, 'neutral' | 'green' | 'gold'> = {
  NEW: 'gold',
  READ: 'neutral',
  ACTIONED: 'green',
  NOTED: 'neutral',
};

export default function AdminFeedbackPage() {
  const { portalFetch } = usePortalApi();
  const [feedback, setFeedback] = useState<FeedbackRow[] | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  const load = useCallback(async () => {
    const params = statusFilter ? `?status=${statusFilter}` : '';
    const [feedbackData, analyticsData] = await Promise.all([
      portalFetch<FeedbackRow[]>(`/feedback${params}`),
      portalFetch<Analytics>('/feedback/analytics'),
    ]);
    setFeedback(feedbackData);
    setAnalytics(analyticsData);
  }, [portalFetch, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateStatus(id: string, status: FeedbackStatus) {
    await portalFetch(`/feedback/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await load();
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Feedback</h1>
        <div className="w-56">
          <Select label="Status" options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} />
        </div>
      </div>

      {!feedback ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading feedback" />
        </div>
      ) : feedback.length === 0 ? (
        <EmptyState title="No feedback" description="Nothing matches this filter right now." />
      ) : (
        <div className="flex flex-col gap-3">
          {feedback.map((item) => (
            <Card key={item.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-ink">
                    {item.isAnonymous
                      ? 'Anonymous'
                      : item.person
                        ? `${item.person.firstName} ${item.person.lastName}`
                        : (item.guestName ?? 'Guest')}
                  </p>
                  <p className="text-sm text-ink-soft">{item.type} · {formatDate(item.createdAt)}</p>
                </div>
                <Badge tone={STATUS_TONE[item.status]}>{item.status}</Badge>
              </div>
              <p className="text-sm text-ink">{item.content}</p>
              <div className="border-t border-ink/10 pt-3">
                <select
                  defaultValue={item.status}
                  onChange={(e) => updateStatus(item.id, e.target.value as FeedbackStatus)}
                  className="h-9 rounded-md border border-ink/15 bg-white px-2 text-sm"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </Card>
          ))}
        </div>
      )}

      {analytics && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-lg font-semibold text-ink">Analytics</h2>
          </CardHeader>
          <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <p className="mb-2 text-sm font-medium text-ink-soft">By Type</p>
              <ul className="flex flex-col gap-1 text-sm text-ink">
                {analytics.byType.map((g, i) => (
                  <li key={i}>{String(g.type)}: {g._count}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-ink-soft">By Status</p>
              <ul className="flex flex-col gap-1 text-sm text-ink">
                {analytics.byStatus.map((g, i) => (
                  <li key={i}>{String(g.status)}: {g._count}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium text-ink-soft">By Sentiment</p>
              <ul className="flex flex-col gap-1 text-sm text-ink">
                {analytics.bySentiment.map((g, i) => (
                  <li key={i}>{g.sentiment ? String(g.sentiment) : 'Unscored'}: {g._count}</li>
                ))}
              </ul>
            </div>
          </CardBody>
        </Card>
      )}
    </Container>
  );
}
