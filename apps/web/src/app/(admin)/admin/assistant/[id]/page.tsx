'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, ShieldAlert, UserRound } from 'lucide-react';
import { Badge, Button, Card, CardBody, Container, Spinner } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { channelLabel, ConvoStatus, Reason, REASON, STATUS, TOOL_LABEL, whenLabel } from '../shared';

interface Message {
  id: string;
  author: 'USER' | 'ASSISTANT' | 'STAFF';
  body: string;
  actions: { tool: string; result: string }[] | null;
  createdAt: string;
}
interface Convo {
  id: string;
  phone: string;
  profileName: string | null;
  status: ConvoStatus;
  windowOpen: boolean;
  createdAt: string;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  person: { id: string; firstName: string; lastName: string; email: string | null } | null;
  messages: Message[];
  handovers: { id: string; reason: Reason; summary: string; createdAt: string; resolvedAt: string | null }[];
}

// WhatsApp formatting: *bold* and _italic_.
function waText(t: string) {
  return t.split(/(\*[^*\n]+\*|_[^_\n]+_)/g).map((part, i) =>
    /^\*[^*]+\*$/.test(part) ? <strong key={i}>{part.slice(1, -1)}</strong> : /^_[^_]+_$/.test(part) ? <em key={i}>{part.slice(1, -1)}</em> : part,
  );
}

export default function AssistantConversationPage() {
  const { id } = useParams<{ id: string }>();
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const [c, setC] = useState<Convo | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  const load = useCallback(
    () =>
      portalFetch<Convo>(`/assistant/conversations/${id}`)
        .then(setC)
        .catch((err) => setBlocked(err instanceof ApiError && err.detail ? err.detail : 'This conversation could not be opened.')),
    [portalFetch, id],
  );
  useEffect(() => {
    load();
    const t = setInterval(load, 15_000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [c?.messages.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      setC(await portalFetch<Convo>(`/assistant/conversations/${id}/reply`, { method: 'POST', body: JSON.stringify({ text }) }));
      setText('');
      toast('Sent on WhatsApp. The assistant will stay quiet until you hand back.');
    } catch (err) {
      toast(err instanceof ApiError && err.detail ? err.detail : 'Not sent. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function setMode(mode: 'HUMAN' | 'ASSISTANT') {
    setC(await portalFetch<Convo>(`/assistant/conversations/${id}/mode`, { method: 'POST', body: JSON.stringify({ mode }) }));
    toast(mode === 'ASSISTANT' ? 'Handed back to the assistant. Open handovers are marked done.' : 'You have taken over. The assistant is quiet.');
  }

  if (blocked)
    return (
      <Container className="flex max-w-3xl flex-col gap-4 py-8">
        <Link href="/admin/assistant" className="flex items-center gap-1 text-[15px] font-medium text-forest hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden /> All conversations
        </Link>
        <p className="rounded-xl bg-white p-4 text-[15px] text-ink ring-1 ring-ivory-line">{blocked}</p>
      </Container>
    );
  if (!c) return <Container className="py-8"><Spinner label="Loading conversation" /></Container>;
  const name = c.person ? `${c.person.firstName} ${c.person.lastName}` : c.contactName ?? (c.phone.startsWith('web-') ? 'Website visitor' : c.profileName ?? c.phone);
  const open = c.handovers.filter((h) => !h.resolvedAt);

  return (
    <Container className="flex max-w-3xl flex-col gap-5 py-8">
      <Link href="/admin/assistant" className="flex items-center gap-1 text-[15px] font-medium text-forest hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All conversations
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{name}</h1>
          <p className="text-[15px] text-ink-soft">
            {channelLabel(c.phone)}
            {c.person && (
              <>
                {' · '}
                <Link href={`/admin/people/${c.person.id}`} className="font-medium text-forest hover:underline">Open their record</Link>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Badge>
          {c.status === 'HUMAN' || c.status === 'NEEDS_HUMAN' ? (
            <Button size="sm" intent="secondary" onClick={() => setMode('ASSISTANT')}>
              <Bot className="mr-1.5 h-4 w-4" aria-hidden /> Hand back to assistant
            </Button>
          ) : c.status === 'OPEN' ? (
            <Button size="sm" intent="secondary" onClick={() => setMode('HUMAN')}>
              <UserRound className="mr-1.5 h-4 w-4" aria-hidden /> Take over
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 rounded-xl bg-white p-4 text-[15px] text-ink ring-1 ring-ivory-line">
        <span><span className="text-ink-soft">Started:</span> {whenLabel(c.createdAt)}</span>
        <span><span className="text-ink-soft">Name:</span> {c.contactName ?? (c.person ? `${c.person.firstName} ${c.person.lastName}` : 'not given')}</span>
        <span><span className="text-ink-soft">Phone:</span> {c.contactPhone ?? (c.phone.startsWith('+') ? c.phone : 'not given')}</span>
        <span><span className="text-ink-soft">Email:</span> {c.contactEmail ?? c.person?.email ?? 'not given'}</span>
      </div>

      {open.map((h) => (
        <div key={h.id} className={`flex gap-3 rounded-xl p-4 text-[15px] ${h.reason === 'SAFEGUARDING' ? 'bg-red-50 text-red-800 ring-1 ring-red-200' : 'bg-brass/10 text-midnight ring-1 ring-brass/30'}`}>
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">{REASON[h.reason]} · {whenLabel(h.createdAt)}</p>
            <p>{h.summary}</p>
          </div>
        </div>
      ))}

      <Card>
        <CardBody className="flex flex-col gap-3 bg-[#EFEAE2] p-4">
          {c.messages.map((m) => {
            const mine = m.author !== 'USER';
            return (
              <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[15px] shadow-sm ${m.author === 'USER' ? 'bg-white text-ink' : m.author === 'STAFF' ? 'bg-[#D9FDD3] text-ink' : 'bg-[#E7F3FF] text-ink'}`}>
                  {waText(m.body)}
                </div>
                <span className="mt-1 text-[12px] text-ink-soft">
                  {m.author === 'ASSISTANT' ? 'Assistant' : m.author === 'STAFF' ? 'Staff' : name} · {whenLabel(m.createdAt)}
                </span>
                {m.actions?.length ? (
                  <span className="mt-1 flex flex-wrap justify-end gap-1">
                    {m.actions.map((a, i) => (
                      <span key={i} title={a.result} className="rounded-full bg-white/80 px-2 py-0.5 text-[12px] text-midnight ring-1 ring-ivory-line">
                        {TOOL_LABEL[a.tool] ?? a.tool}
                      </span>
                    ))}
                  </span>
                ) : null}
              </div>
            );
          })}
          <div ref={end} />
        </CardBody>
      </Card>

      {c.status === 'OPTED_OUT' ? (
        <p className="text-[15px] text-ink-soft">They sent STOP, so no messages can be sent here. Call or email them if needed.</p>
      ) : c.windowOpen ? (
        <form onSubmit={send} className="flex flex-col gap-2">
          <label htmlFor="reply" className="text-[15px] font-medium text-midnight">
            {c.phone.startsWith('web-') ? 'Reply in the website chat (they see it while the chat is open)' : 'Reply on WhatsApp as the church'}
          </label>
          <textarea
            id="reply"
            rows={3}
            maxLength={1400}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="rounded-xl border border-ivory-line bg-white p-3 text-[15px] text-ink focus:border-midnight focus:outline-none"
            placeholder="Type your reply. Your first name is added at the end."
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send'}</Button>
          </div>
        </form>
      ) : (
        <p className="rounded-xl bg-white p-4 text-[15px] text-ink-soft ring-1 ring-ivory-line">
          {c.phone.startsWith('web-')
            ? 'This website visitor has not written for over 24 hours, so they are unlikely to see a reply here. Use any contact details they gave in the chat.'
            : `WhatsApp only allows replies within 24 hours of their last message. Please call them on ${c.phone}${c.person?.email ? ` or email ${c.person.email}` : ''}.`}
        </p>
      )}
    </Container>
  );
}
