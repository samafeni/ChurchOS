'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { MessageCircle, ShieldAlert } from 'lucide-react';
import { Badge, Card, CardBody, Container, EmptyState, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { channelLabel, ConvoStatus, Reason, REASON, STATUS, whenLabel } from './shared';
import { TryAssistant } from './TryAssistant';

interface Row {
  id: string;
  phone: string;
  profileName: string | null;
  status: ConvoStatus;
  updatedAt: string;
  person: { id: string; firstName: string; lastName: string } | null;
  messages: { body: string; author: 'USER' | 'ASSISTANT' | 'STAFF'; createdAt: string }[];
  handovers: { id: string; reason: Reason; summary: string; createdAt: string }[];
}

// The Pastor's Assistant inbox: every WhatsApp conversation, with the ones
// that need a person at the top.
export default function AssistantInboxPage() {
  const { portalFetch } = usePortalApi();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<'NEEDS_HUMAN' | 'ALL'>('NEEDS_HUMAN');

  const load = useCallback(() => portalFetch<Row[]>(`/assistant/conversations?filter=${filter}`).then(setRows), [portalFetch, filter]);
  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  const sorted = rows
    ? [...rows].sort((a, b) => {
        const urgent = (r: Row) => (r.handovers.some((h) => h.reason === 'SAFEGUARDING') ? 0 : r.status === 'NEEDS_HUMAN' ? 1 : 2);
        return urgent(a) - urgent(b) || b.updatedAt.localeCompare(a.updatedAt);
      })
    : null;

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Pastor&apos;s Assistant</h1>
          <p className="text-[15px] text-ink-soft">WhatsApp and website chats. The assistant answers; anything it hands over appears here first.</p>
        </div>
        <div className="flex rounded-xl bg-white p-1 ring-1 ring-ivory-line">
          {(['NEEDS_HUMAN', 'ALL'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-lg px-4 py-2 text-[15px] font-medium ${filter === f ? 'bg-midnight text-ivory' : 'text-midnight hover:bg-midnight/5'}`}
            >
              {f === 'NEEDS_HUMAN' ? 'Needs a person' : 'All conversations'}
            </button>
          ))}
        </div>
      </div>

      <TryAssistant />

      {!sorted ? (
        <Spinner label="Loading conversations" />
      ) : !sorted.length ? (
        <EmptyState
          icon={<MessageCircle className="h-6 w-6" aria-hidden />}
          title={filter === 'NEEDS_HUMAN' ? 'Nothing waiting' : 'No conversations yet'}
          description={filter === 'NEEDS_HUMAN' ? 'The assistant is handling everything. Handovers appear here.' : 'Conversations appear here once people message the church on WhatsApp.'}
        />
      ) : (
        <Card>
          <CardBody className="p-0">
            <ul>
              {sorted.map((r) => {
                const last = r.messages[0];
                const urgent = r.handovers.some((h) => h.reason === 'SAFEGUARDING');
                const name = r.person ? `${r.person.firstName} ${r.person.lastName}` : r.profileName ?? r.phone;
                return (
                  <li key={r.id} className="border-b border-ivory-line last:border-0">
                    <Link href={`/admin/assistant/${r.id}`} className={`flex items-start gap-4 px-5 py-4 hover:bg-ivory/60 ${urgent ? 'bg-red-50/60' : ''}`}>
                      <span className={`mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${urgent ? 'bg-red-100 text-red-700' : 'bg-green-50 text-green-700'}`}>
                        {urgent ? <ShieldAlert className="h-5 w-5" aria-hidden /> : <MessageCircle className="h-5 w-5" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-midnight">{name}</span>
                          <span className="text-[13px] text-ink-soft">{channelLabel(r.phone)}</span>
                          <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                        </span>
                        {r.handovers.map((h) => (
                          <span key={h.id} className={`mt-1 block text-[14px] ${h.reason === 'SAFEGUARDING' ? 'font-semibold text-red-700' : 'text-midnight'}`}>
                            {REASON[h.reason]}: {h.summary}
                          </span>
                        ))}
                        {last && (
                          <span className="mt-1 block truncate text-[14px] text-ink-soft">
                            {last.author === 'USER' ? '' : last.author === 'STAFF' ? 'You: ' : 'Assistant: '}
                            {last.body}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-[13px] text-ink-soft">{whenLabel(r.updatedAt)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardBody>
        </Card>
      )}
    </Container>
  );
}
