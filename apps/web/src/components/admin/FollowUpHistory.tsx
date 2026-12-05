'use client';

import { useEffect, useState } from 'react';
import { MessageCircleHeart } from 'lucide-react';
import { Card, CardHeader, CardBody } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';

interface Row {
  key: string;
  summary: string;
  sentAt: string;
}

const NICE: [RegExp, string][] = [
  [/FOUNDATION_CLASS/g, 'Foundation Class'],
  [/BAPTISM/g, 'Baptism Class'],
  [/WORKERS_IN_TRAINING/g, 'Workers in Training'],
];
const nice = (s: string) => NICE.reduce((t, [re, w]) => t.replace(re, w), s);

// What the automatic follow-up has sent this person.
export function FollowUpHistory({ personId }: { personId: string }) {
  const { portalFetch } = usePortalApi();
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    portalFetch<Row[]>(`/people/${personId}/follow-ups`).then(setRows).catch(() => setRows([]));
  }, [portalFetch, personId]);
  if (!rows) return null;
  return (
    <Card>
      <CardHeader className="flex items-center gap-2">
        <MessageCircleHeart className="h-5 w-5 text-forest" aria-hidden />
        <h2 className="font-display text-lg font-semibold text-ink">Follow-up sent</h2>
      </CardHeader>
      <CardBody>
        {rows.length === 0 ? (
          <p className="text-[15px] text-ink-soft">Nothing sent yet.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-[15px]">
            {rows.map((r) => (
              <li key={r.key} className="flex justify-between gap-3">
                <span className="text-ink">{nice(r.summary)}</span>
                <span className="shrink-0 text-ink-soft">{formatDate(r.sentAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
