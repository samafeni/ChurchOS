'use client';

import { MessageCircle } from 'lucide-react';

// Anything on the page can open the chat panel, optionally with a first
// message ready to send.
export const OPEN_CHAT_EVENT = 'rccgcpc:open-chat';
export function openChat(message?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT, { detail: { message } }));
}

// Big button: "Chat with us now".
export function ChatNowButton({ label = 'Chat with us now', message }: { label?: string; message?: string }) {
  return (
    <button
      type="button"
      onClick={() => openChat(message)}
      className="inline-flex h-12 items-center gap-2 rounded-full bg-brass px-6 text-[16px] font-semibold text-midnight shadow-sm transition hover:bg-brass-light"
    >
      <MessageCircle className="h-5 w-5" aria-hidden /> {label}
    </button>
  );
}

// Small line above a form: "Prefer to chat? Ask our assistant".
export function PreferToChat({ message, what }: { message: string; what: string }) {
  return (
    <p className="mb-4 flex flex-wrap items-center gap-x-2 rounded-xl bg-white px-4 py-3 text-[15px] text-[#3E4456] ring-1 ring-ivory-line">
      <MessageCircle className="h-4 w-4 text-brass-dark" aria-hidden />
      Prefer to chat?
      <button type="button" onClick={() => openChat(message)} className="font-semibold text-midnight underline decoration-brass underline-offset-4 hover:text-forest">
        Ask our assistant to {what}
      </button>
    </p>
  );
}
