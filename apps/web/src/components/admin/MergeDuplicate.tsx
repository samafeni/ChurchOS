'use client';

import { useEffect, useState } from 'react';
import { Merge } from 'lucide-react';
import { Button, Card, CardBody, CardHeader } from '@/components/ui';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';

interface Candidate { id: string; firstName: string; lastName: string; email: string; phone: string | null; memberNumber: string | null; status: string }
const digits = (s: string | null | undefined) => (s ?? '').replace(/\D/g, '').replace(/^0/, '44');

// Super Admin: merge a duplicate record of the same person into this one.
// Everything linked to it moves here, its email becomes an alternative email
// (still works for signing in) and the duplicate record is deleted.
export function MergeDuplicate({ person, onMerged }: { person: Candidate & { alternativeEmails?: string[] }; onMerged: () => void }) {
  const { portalFetch } = usePortalApi();
  const ask = useConfirm();
  const [candidates, setCandidates] = useState<Candidate[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Likely duplicates: same surname (and first name), or the same phone number.
    portalFetch<{ data: Candidate[] }>(`/people?limit=100&q=${encodeURIComponent(person.lastName)}`)
      .then((r) => {
        const phone = digits(person.phone);
        setCandidates(r.data.filter((c) => c.id !== person.id && !c.email.endsWith('@deleted.invalid') && (c.firstName.trim().toLowerCase() === person.firstName.trim().toLowerCase() || (phone && digits(c.phone) === phone))));
      })
      .catch(() => setCandidates([]));
  }, [portalFetch, person.id, person.lastName, person.firstName, person.phone]);

  async function merge(c: Candidate) {
    if (
      !(await ask({
        title: `Merge ${c.firstName} ${c.lastName} (${c.email}) into this record?`,
        impact: [
          `Everything linked to ${c.memberNumber ?? 'that record'} (giving, Gift Aid, roles, groups, training, prayer, messages) moves to ${person.memberNumber ?? 'this record'}.`,
          `${c.email} is kept here as an alternative email, and still works for signing in.`,
          c.memberNumber
            ? `The duplicate is then removed for good. Its member number ${c.memberNumber} is retired and never given to anyone else. This can't be undone.`
            : `The duplicate record is then deleted for good. This can't be undone.`,
        ],
        confirmLabel: 'Merge and remove duplicate',
      }))
    )
      return;
    setBusy(true);
    setMsg(null);
    try {
      await portalFetch(`/people/${person.id}/merge`, { method: 'POST', body: JSON.stringify({ duplicateId: c.id }) });
      setMsg({ ok: true, text: `Merged. ${c.email} is now an alternative email on this record.` });
      setCandidates((list) => list?.filter((x) => x.id !== c.id) ?? null);
      onMerged();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Could not merge these records.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Merge className="h-5 w-5" aria-hidden /> Duplicate records</h2>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        {Boolean(person.alternativeEmails?.length) && (
          <p className="text-[15px] text-ink">Alternative emails: <span className="font-medium">{person.alternativeEmails!.join(', ')}</span></p>
        )}
        {candidates === null ? (
          <p className="text-[15px] text-ink-soft">Looking for duplicates…</p>
        ) : !candidates.length ? (
          <p className="text-[15px] text-ink-soft">No other records with this name or phone number.</p>
        ) : (
          <>
            <p className="text-[15px] text-ink-soft">These look like the same person. Merge them into this record to keep one record (one text, one email, correct numbers).</p>
            <ul className="divide-y divide-ink/5">
              {candidates.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="min-w-0 flex-1 text-[15px]">
                    <span className="font-medium text-ink">{c.firstName} {c.lastName}</span>
                    <span className="block text-sm text-ink-soft">{c.email} · {c.memberNumber ?? 'no number'} · {c.status.toLowerCase()}{digits(c.phone) && digits(c.phone) === digits(person.phone) ? ' · same phone' : ''}</span>
                  </span>
                  <Button type="button" intent="secondary" size="sm" onClick={() => merge(c)} disabled={busy}>Merge into this record</Button>
                </li>
              ))}
            </ul>
          </>
        )}
        {msg && <p className={`text-[15px] ${msg.ok ? 'text-green-700' : 'text-red-700'}`} role="status">{msg.text}</p>}
      </CardBody>
    </Card>
  );
}
