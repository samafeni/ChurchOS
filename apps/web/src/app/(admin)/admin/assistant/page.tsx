'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Mail, MessageCircle, Phone, ShieldAlert, UserRound } from 'lucide-react';
import { Badge, Card, CardBody, Container, EmptyState, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { channelLabel, ConvoStatus, dayLabel, Reason, REASON, STATUS, whenLabel } from './shared';
import { TryAssistant } from './TryAssistant';

interface Row {
  id: string;
  phone: string;
  profileName: string | null;
  status: ConvoStatus;
  createdAt: string;
  updatedAt: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  _count: { messages: number };
  person: { id: string; firstName: string; lastName: string } | null;
  messages: { body: string; author: 'USER' | 'ASSISTANT' | 'STAFF'; createdAt: string }[];
  handovers: { id: string; reason: Reason; summary: string; createdAt: string }[];
}

// Chats grouped by the day of their latest message, newest day first.
function groupByDay(rows: Row[]): [string, Row[]][] {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = dayLabel(r.updatedAt);
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.entries()];
}

// The Pastor's Assistant inbox: every WhatsApp conversation, with the ones
// that need a person at the top.
export default function AssistantInboxPage() {
  const { portalFetch } = usePortalApi();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<'NEEDS_HUMAN' | 'ALL'>('ALL');

  const load = useCallback(() => portalFetch<Row[]>(`/assistant/conversations?filter=${filter}`).then(setRows), [portalFetch, filter]);
  useEffect(() => {
    load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, [load]);

  const sorted = rows
    ? [...rows].sort((a, b) => {
        const urgent = (r: Row) => (r.handovers.some((h) => h.reason === 'SAFEGUARDING') ? 0 : r.status === 'NEEDS_HUMAN' ? 1 : 2);
        return filter === 'NEEDS_HUMAN' ? urgent(a) - urgent(b) || b.updatedAt.localeCompare(a.updatedAt) : b.updatedAt.localeCompare(a.updatedAt);
      })
    : null;

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Pastor&apos;s Assistant</h1>
          <p className="text-[15px] text-ink-soft">Every WhatsApp and website chat, by day. Contact details visitors share are saved for follow-up. Chats about safeguarding, complaints or money are shown to Super Admins only.</p>
        </div>
        <div className="flex rounded-xl bg-white p-1 ring-1 ring-ivory-line">
          {(['ALL', 'NEEDS_HUMAN'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-lg px-4 py-2 text-[15px] font-medium ${filter === f ? 'bg-midnight text-ivory' : 'text-midnight hover:bg-midnight/5'}`}
            >
              {f === 'NEEDS_HUMAN' ? 'Needs a person' : 'All chats'}
            </button>
          ))}
        </div>
      </div>

      <details className="group rounded-2xl bg-white ring-1 ring-ivory-line open:ring-0">
        <summary className="cursor-pointer list-none px-5 py-3 text-[15px] font-medium text-midnight group-open:hidden">Try the assistant yourself ▸</summary>
        <TryAssistant />
      </details>

      {!sorted ? (
        <Spinner label="Loading conversations" />
      ) : !sorted.length ? (
        <EmptyState
          icon={<MessageCircle className="h-6 w-6" aria-hidden />}
          title={filter === 'NEEDS_HUMAN' ? 'Nothing waiting' : 'No conversations yet'}
          description={filter === 'NEEDS_HUMAN' ? 'The assistant is handling everything. Handovers appear here.' : 'Conversations appear here once people message the church on WhatsApp.'}
        />
      ) : (
        <div className="flex flex-col gap-5">
          {groupByDay(sorted).map(([day, items]) => (
            <section key={day}>
              <h2 className="mb-2 text-[14px] font-semibold uppercase tracking-wide text-ink-soft">
                {day} · {items.length} chat{items.length === 1 ? '' : 's'}
              </h2>
              <Card>
                <CardBody className="p-0">
                  <ul>
                    {items.map((r) => {
                      const last = r.messages[0];
                      const urgent = r.handovers.some((h) => h.reason === 'SAFEGUARDING');
                      const name = r.person ? `${r.person.firstName} ${r.person.lastName}` : r.contactName ?? (r.phone.startsWith('web-') ? 'Website visitor' : r.profileName ?? r.phone);
                      const hasContact = r.person || r.contactEmail || r.contactPhone || r.phone.startsWith('+');
                      return (
                        <li key={r.id} className="border-b border-ivory-line last:border-0">
                          <Link href={`/admin/assistant/${r.id}`} className={`flex items-start gap-4 px-5 py-4 hover:bg-ivory/60 ${urgent ? 'bg-red-50/60' : ''}`}>
                            <span className={`mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${urgent ? 'bg-red-100 text-red-700' : 'bg-green-50 text-green-700'}`}>
                              {urgent ? <ShieldAlert className="h-5 w-5" aria-hidden /> : <MessageCircle className="h-5 w-5" aria-hidden />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-midnight">{name}</span>
                                <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                                {r.person && (
                                  <span className="flex items-center gap-1 text-[13px] text-forest">
                                    <UserRound className="h-3.5 w-3.5" aria-hidden /> On church records
                                  </span>
                                )}
                              </span>
                              <span className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-ink-soft">
                                <span>{channelLabel(r.phone)}</span>
                                {r.contactPhone && !r.phone.startsWith('+') && (
                                  <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" aria-hidden /> {r.contactPhone}</span>
                                )}
                                {r.contactEmail && (
                                  <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" aria-hidden /> {r.contactEmail}</span>
                                )}
                                {!hasContact && <span className="text-brass-dark">No contact details yet</span>}
                                <span>{r._count.messages} message{r._count.messages === 1 ? '' : 's'}</span>
                              </span>
                              {r.handovers.map((h) => (
                                <span key={h.id} className={`mt-1 block text-[14px] ${h.reason === 'SAFEGUARDING' ? 'font-semibold text-red-700' : 'text-midnight'}`}>
                                  {REASON[h.reason]}: {h.summary}
                                </span>
                              ))}
                              {last && (
                                <span className="mt-1 block truncate text-[14px] text-ink-soft">
                                  {last.author === 'USER' ? '' : last.author === 'STAFF' ? 'Staff: ' : 'Assistant: '}
                                  {last.body}
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-right text-[13px] text-ink-soft">
                              {whenLabel(r.updatedAt)}
                              <span className="block text-[12px]">started {whenLabel(r.createdAt)}</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </CardBody>
              </Card>
            </section>
          ))}
        </div>
      )}
    </Container>
  );
}
