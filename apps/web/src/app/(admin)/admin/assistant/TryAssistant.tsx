'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw } from 'lucide-react';
import { Button, Card, CardBody } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { TOOL_LABEL } from './shared';

interface Msg {
  id: string;
  author: 'USER' | 'ASSISTANT' | 'STAFF';
  body: string;
  actions: { tool: string; result: string }[] | null;
}

// WhatsApp formatting: *bold* and _italic_, shown as they look on a phone.
function waText(t: string) {
  return t.split(/(\*[^*\n]+\*|_[^_\n]+_)/g).map((part, i) =>
    /^\*[^*]+\*$/.test(part) ? <strong key={i}>{part.slice(1, -1)}</strong> : /^_[^_]+_$/.test(part) ? <em key={i}>{part.slice(1, -1)}</em> : part,
  );
}

// Chat with the real assistant here, without WhatsApp. Anything it does
// (holding an appointment, sending a prayer request) really happens.
export function TryAssistant() {
  const { portalFetch } = usePortalApi();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [msgs.length, busy]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText('');
    setMsgs((m) => [...m, { id: `local-${Date.now()}`, author: 'USER', body: t, actions: null }]);
    setBusy(true);
    try {
      const c = await portalFetch<{ messages: Msg[] }>('/assistant/test', { method: 'POST', body: JSON.stringify({ text: t }) });
      setMsgs(c.messages);
    } catch {
      setMsgs((m) => [...m, { id: `err-${Date.now()}`, author: 'ASSISTANT', body: 'Something went wrong. Please try again.', actions: null }]);
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    await portalFetch('/assistant/test/reset', { method: 'POST' });
    setMsgs([]);
  }

  return (
    <Card>
      <CardBody className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-semibold text-midnight">
              <Bot className="h-5 w-5" aria-hidden /> Try the assistant
            </p>
            <p className="text-[14px] text-ink-soft">Chat as if you were on WhatsApp. Real actions happen (appointments are held, prayer requests sent), so mark them as tests.</p>
          </div>
          <Button size="sm" intent="ghost" onClick={reset}>
            <RotateCcw className="mr-1.5 h-4 w-4" aria-hidden /> Start again
          </Button>
        </div>
        <div className="flex max-h-[420px] min-h-[160px] flex-col gap-2 overflow-y-auto rounded-xl bg-[#EFEAE2] p-3">
          {!msgs.length && <p className="m-auto text-[14px] text-ink-soft">Try: &quot;What time is church on Sunday?&quot; or &quot;Can I book to see the pastor?&quot;</p>}
          {msgs.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.author === 'USER' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-[15px] shadow-sm ${m.author === 'USER' ? 'bg-[#D9FDD3]' : 'bg-white'}`}>{waText(m.body)}</div>
              {m.actions?.length ? (
                <span className="mt-1 flex flex-wrap gap-1">
                  {m.actions.map((a, i) => (
                    <span key={i} title={a.result} className="rounded-full bg-white/80 px-2 py-0.5 text-[12px] text-midnight ring-1 ring-ivory-line">
                      {TOOL_LABEL[a.tool] ?? a.tool}
                    </span>
                  ))}
                </span>
              ) : null}
            </div>
          ))}
          {busy && <div className="self-start rounded-2xl bg-white px-3.5 py-2 text-[15px] text-ink-soft shadow-sm">typing…</div>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1400}
            placeholder="Type a message"
            aria-label="Message to the assistant"
            className="h-11 flex-1 rounded-xl border border-ivory-line bg-white px-3 text-[15px] focus:border-midnight focus:outline-none"
          />
          <Button type="submit" disabled={busy || !text.trim()}>Send</Button>
        </form>
      </CardBody>
    </Card>
  );
}
