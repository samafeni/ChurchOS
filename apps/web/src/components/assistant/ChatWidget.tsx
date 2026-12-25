'use client';

import Image from 'next/image';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { apiFetch } from '@/services/api-client';
import { churchProfile } from '@/lib/church-profile';
import { OPEN_CHAT_EVENT } from './OpenChat';
import { church } from '@churchos/church-config';

interface Msg {
  id: string;
  author: 'USER' | 'ASSISTANT' | 'STAFF';
  body: string;
}

const KEY = 'rccgcpc-chat-session';
const GREETING =
  `Hello, and welcome to ${church.name}! I'm the church's assistant. I can help with service times, directions, events, booking time with ${church.pastors.familiar}, or a prayer request. How can I help you today?`;

function sessionId(): string {
  try {
    const existing = localStorage.getItem(KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

// WhatsApp-style formatting: *bold*, _italic_, and links made clickable.
function rich(t: string) {
  return t.split(/(\*[^*\n]+\*|_[^_\n]+_|https?:\/\/[^\s)]+)/g).map((part, i) => {
    if (/^\*[^*]+\*$/.test(part)) return <strong key={i}>{part.slice(1, -1)}</strong>;
    if (/^_[^_]+_$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
    if (/^https?:\/\//.test(part)) {
      // A link at the end of a sentence: the full stop is not part of it.
      const trail = part.match(/[.,;:!?]+$/)?.[0] ?? '';
      const url = trail ? part.slice(0, -trail.length) : part;
      const label = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      return (
        <span key={i}>
          <a href={url} target={url.includes(church.domain) ? undefined : '_blank'} rel="noreferrer" className="font-medium text-midnight underline">
            {label.length > 40 ? `${label.slice(0, 38)}…` : label}
          </a>
          {trail}
        </span>
      );
    }
    return part;
  });
}

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
    <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.04 21.5h-.01a9.43 9.43 0 0 1-4.8-1.31l-.35-.2-3.57.93.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.37 9.37 0 0 1 2.76 6.68c0 5.21-4.24 9.43-9.44 9.43zm8.04-17.47A11.3 11.3 0 0 0 12.04.7C5.77.7.67 5.8.67 12.07c0 2 .52 3.96 1.52 5.69L.57 23.3l5.67-1.49a11.34 11.34 0 0 0 5.8 1.48h.01c6.27 0 11.37-5.1 11.37-11.37 0-3.04-1.18-5.89-3.34-8.04z" />
  </svg>
);

// The Pastor's Assistant on every public page, like a receptionist at the
// door: website chat (orange-gold) and, once the number is live, WhatsApp.
// aboveBottomNav: the public site's phone bottom bar needs the button lifted.
export function ChatWidget({ aboveBottomNav = true }: { aboveBottomNav?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState(false);
  const sid = useRef<string>('');
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!sid.current) return;
    try {
      const r = await apiFetch<{ messages: Msg[]; staffReplying: boolean }>(`/assistant/web/${sid.current}`);
      setMsgs(r.messages);
      setStaff(r.staffReplying);
    } catch {
      /* offline: keep what we have */
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    if (!sid.current) sid.current = sessionId();
    void load();
    input.current?.focus();
    // Staff can reply from the church inbox while the chat is open.
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [open, load]);

  // Opened from a page button ("Chat with us now", "Prefer to chat?").
  useEffect(() => {
    const onOpen = (e: Event) => {
      const message = (e as CustomEvent<{ message?: string }>).detail?.message;
      setOpen(true);
      if (message) setText(message);
    };
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [msgs.length, busy, open]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText('');
    setMsgs((m) => [...m, { id: `local-${Date.now()}`, author: 'USER', body: t }]);
    setBusy(true);
    try {
      const r = await apiFetch<{ messages: Msg[]; staffReplying: boolean }>('/assistant/web', {
        method: 'POST',
        body: JSON.stringify({ sessionId: sid.current, text: t }),
      });
      setMsgs(r.messages);
      setStaff(r.staffReplying);
    } catch {
      setMsgs((m) => [...m, { id: `err-${Date.now()}`, author: 'ASSISTANT', body: `Sorry, that did not send. Please try again in a moment, or email ${church.email}.` }]);
    } finally {
      setBusy(false);
    }
  }

  const wa = churchProfile.assistantWhatsapp;

  return (
    <div className={`fixed ${aboveBottomNav ? 'bottom-20' : 'bottom-4'} right-4 z-50 flex flex-col items-end gap-3 print:hidden md:bottom-6 md:right-6`}>
      {open && (
        <div
          role="dialog"
          aria-label="Chat with the church"
          className="flex h-[min(560px,calc(100dvh-9rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-midnight/10"
        >
          <div className="flex items-center gap-3 bg-midnight px-4 py-3 text-ivory">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white">
              <Image src="/images/rccg-logo.png" alt="" width={34} height={34} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold">{church.shortName} Assistant</span>
              <span className="block text-[12px] text-brass-light">{staff ? 'A member of the church team is replying' : 'Typically replies instantly'}</span>
            </span>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close chat" className="rounded-full p-1.5 hover:bg-white/10">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-2 overflow-y-auto bg-[#F6F2EA] p-3 text-[15px] leading-snug">
            <div className="max-w-[88%] self-start whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-ink shadow-sm">{GREETING}</div>
            {msgs.map((m) => (
              <div
                key={m.id}
                className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 shadow-sm ${
                  m.author === 'USER' ? 'self-end rounded-tr-sm bg-midnight text-ivory' : 'self-start rounded-tl-sm bg-white text-ink'
                }`}
              >
                {m.author === 'STAFF' && <span className="mb-0.5 block text-[12px] font-semibold text-brass-dark">Church team</span>}
                {m.author === 'USER' ? m.body : rich(m.body)}
              </div>
            ))}
            {busy && (
              <div className="self-start rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-ink-soft shadow-sm" aria-live="polite">
                <span className="inline-flex gap-1">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-ink-soft/60 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-ink-soft/60 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-ink-soft/60" />
                </span>
              </div>
            )}
            <div ref={end} />
          </div>

          <form onSubmit={send} className="flex items-center gap-2 border-t border-ivory-line bg-white p-2.5">
            <input
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={1000}
              placeholder="Type a message…"
              aria-label="Your message"
              className="h-11 min-w-0 flex-1 rounded-full bg-ivory px-4 text-[16px] text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-brass"
            />
            <button
              type="submit"
              disabled={busy || !text.trim()}
              aria-label="Send"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brass text-midnight transition hover:bg-brass-light disabled:opacity-40"
            >
              <Send className="h-5 w-5" aria-hidden />
            </button>
          </form>
          <p className="bg-white px-3 pb-2 text-center text-[11px] text-ink-soft">
            AI assistant. Chats are kept 12 months to help us care for you. <a href="/privacy-policy" className="underline">Privacy</a>
          </p>
        </div>
      )}

      <div className="flex items-center gap-2">
        {wa && !open && (
          <a
            href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hello ${church.name}`)}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-12 items-center gap-2 rounded-full bg-[#25D366] px-4 text-[15px] font-semibold text-white shadow-lg hover:brightness-95"
          >
            <WhatsAppIcon /> <span className="hidden sm:inline">WhatsApp us</span>
          </a>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? 'Close chat' : 'Chat with us'}
          className={`flex h-12 items-center gap-2 rounded-full bg-brass text-[15px] font-semibold text-midnight shadow-lg transition hover:bg-brass-light ${open ? 'w-12 justify-center' : 'px-4'}`}
        >
          {open ? <X className="h-5 w-5" aria-hidden /> : <><MessageCircle className="h-5 w-5" aria-hidden /> Chat with us</>}
        </button>
      </div>
    </div>
  );
}
