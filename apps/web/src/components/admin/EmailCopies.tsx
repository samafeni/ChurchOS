'use client';

import { FormEvent, useState } from 'react';
import { Mail } from 'lucide-react';
import { Button, Card, CardBody, Input } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';

// Super Admin: every email the church sends this person is also copied to
// these inboxes (e.g. a personal Gmail), so nothing is missed.
export function EmailCopies({ personId, initial }: { personId: string; initial: string[] }) {
  const { portalFetch } = usePortalApi();
  const [value, setValue] = useState(initial.join(', '));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const emails = value.split(/[,\s;]+/).map((x) => x.trim()).filter(Boolean);
      const r = await portalFetch<{ copyEmailsTo: string[] }>(`/people/${personId}/email-copies`, { method: 'PUT', body: JSON.stringify({ emails }) });
      setValue(r.copyEmailsTo.join(', '));
      setMsg({ ok: true, text: r.copyEmailsTo.length ? 'Saved. Every email to this person is now copied there.' : 'Saved. No copies.' });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={save} className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Mail className="h-5 w-5 text-brass" aria-hidden /> Copy emails to</h2>
          <p className="text-sm text-ink-soft">Every email the church sends this person (alerts, reports, lists) is also sent to these addresses. Up to 3, separated by commas.</p>
          <Input label="Email addresses" value={value} onChange={(e) => setValue(e.target.value)} placeholder="e.g. name@gmail.com" />
          <div><Button type="submit" disabled={busy}>Save</Button></div>
          {msg && <p className={`text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`} role="status">{msg.text}</p>}
        </form>
      </CardBody>
    </Card>
  );
}
