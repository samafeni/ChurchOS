'use client';

import { useEffect, useState } from 'react';
import { Check, Link as LinkIcon, Share2 } from 'lucide-react';
import { usePortalApi } from '@/hooks/usePortalApi';

// "Invite family & friends": an editable message with the family's invitation
// link; the green button opens WhatsApp with it ready to send.
export function InviteShare({ bookingId }: { bookingId: string }) {
  const { portalFetch } = usePortalApi();
  const [inv, setInv] = useState<{ url: string; message: string } | null>(null);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState(false);

  useEffect(() => {
    portalFetch<{ url: string; message: string }>('/thanksgiving/mine/invite', { method: 'POST', body: JSON.stringify({ bookingId }) })
      .then((r) => {
        setInv(r);
        setText(r.message);
      })
      .catch(() => setErr(true));
  }, [bookingId, portalFetch]);

  if (err) return null;
  if (!inv) return <p className="text-sm text-ink-soft">Preparing your invitation link…</p>;
  // Always keep the link in the message, even if they edit it out.
  const message = text.includes(inv.url) ? text : `${text.trim()}\n\n${inv.url}`;
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="font-display text-lg font-semibold text-ink">Invite family &amp; friends</p>
        <p className="text-sm text-ink-soft">Send them your invitation. They get the date, time, directions and a countdown.</p>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} className="w-full rounded-lg border border-ink/15 bg-white p-3 text-[15px] leading-relaxed focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/30" aria-label="Invitation message" />
      <div className="flex flex-wrap gap-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full bg-[#25D366] px-5 font-semibold text-white hover:bg-[#1fb857]">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.44 9.9-9.9S17.5 2 12.04 2Z" /></svg>
          Share on WhatsApp
        </a>
        {canShare && (
          <button type="button" onClick={() => navigator.share({ text: message }).catch(() => undefined)} className="inline-flex h-11 items-center gap-2 rounded-full border border-navy/30 px-4 font-semibold text-navy hover:bg-navy-50">
            <Share2 className="h-4 w-4" aria-hidden /> More apps
          </button>
        )}
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(inv.url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-navy/30 px-4 font-semibold text-navy hover:bg-navy-50"
        >
          {copied ? <Check className="h-4 w-4 text-green-700" aria-hidden /> : <LinkIcon className="h-4 w-4" aria-hidden />} {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
    </div>
  );
}
