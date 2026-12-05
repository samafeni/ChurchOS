'use client';

import { useState } from 'react';
import { Button, Textarea } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';

type State = 'STILL_PRAYING' | 'NEWS' | 'ANSWERED';

// "How is your prayer going?" Three choices, with an optional note for news.
// Used in the portal and on the page guests reach from their email.
export function PrayerUpdate({ onSend }: { onSend: (state: State, note?: string) => Promise<void> }) {
  const toast = useToast();
  const [news, setNews] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(state: State) {
    setBusy(true);
    try {
      await onSend(state, note.trim() || undefined);
      toast(state === 'ANSWERED' ? 'Praise God! Thank you for letting us know.' : 'Thank you. We are still praying with you.');
      setNews(false);
      setNote('');
    } catch {
      toast('Your update was not sent. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-ivory/70 p-3">
      <p className="text-[15px] font-medium text-midnight">How is it going?</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" intent="secondary" disabled={busy} onClick={() => send('STILL_PRAYING')}>
          Still praying
        </Button>
        <Button size="sm" intent="secondary" disabled={busy} onClick={() => setNews((n) => !n)}>
          There&apos;s news
        </Button>
        <Button size="sm" intent="primary" disabled={busy} onClick={() => send('ANSWERED')}>
          God has answered!
        </Button>
      </div>
      {news && (
        <div className="flex flex-col gap-2">
          <Textarea label="What has changed?" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          <Button size="sm" intent="primary" className="self-start" disabled={busy || !note.trim()} onClick={() => send('NEWS')}>
            Send update
          </Button>
        </div>
      )}
    </div>
  );
}
