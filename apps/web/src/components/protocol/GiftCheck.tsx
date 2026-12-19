'use client';

import { FormEvent, useState } from 'react';
import { Gift, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { Card, CardBody, Input, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { formatDmy } from '@/lib/format';
import { church } from '@churchos/church-config';

interface GiftLookup {
  id: string;
  householdName: string;
  giftCode: string;
  giftCollectedAt: string | null;
  gaps: string[];
  adults: string[];
  children: string[];
}

// Protocol team on Sunday: type the family's code, check who they are,
// hand over the gift and mark it collected (one per household).
export function GiftCheck() {
  const { portalFetch } = usePortalApi();
  const [family, setFamily] = useState<GiftLookup | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState(false);
  const [justRedeemed, setJustRedeemed] = useState(false);

  async function lookUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code') ?? '').trim();
    if (!code) return;
    setBusy(true);
    setMessage(null);
    setFamily(null);
    setIssued(false);
    setJustRedeemed(false);
    try {
      setFamily(await portalFetch<GiftLookup>(`/families/gift/${encodeURIComponent(code)}`));
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      setMessage({
        tone: 'warn',
        text: status === 404 ? 'No family found with that code. Check the letters and try again.' : status === 403 ? 'Only workers and admins can check gift codes.' : 'Something went wrong. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function markCollected() {
    if (!family) return;
    setBusy(true);
    try {
      const res = await portalFetch<{ giftCollectedAt: string; alreadyCollected: boolean }>(`/families/${family.id}/gift-collected`, { method: 'POST' });
      setFamily({ ...family, giftCollectedAt: res.giftCollectedAt });
      setJustRedeemed(!res.alreadyCollected);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-10">
      <div>
        <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">PROTOCOL TEAM</p>
        <h1 className="mt-2 font-display text-[36px] font-semibold uppercase leading-tight text-midnight">Welcome gift check</h1>
        <p className="mt-2 text-[17px] text-[#3E4456]">Type the code the family shows you, check their names, then hand over the gift. One gift per household.</p>
      </div>

      <Card>
        <CardBody>
          <form onSubmit={lookUp} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input name="code" label="Gift code" placeholder={`${church.codes.giftPrefix}-ABC-123`} autoComplete="off" autoCapitalize="characters" className="text-[20px] tracking-[0.08em]" />
            </div>
            <Button type="submit" size="lg" disabled={busy}>Look up</Button>
          </form>
        </CardBody>
      </Card>

      {message && (
        <p className={`flex gap-2 rounded-xl px-4 py-3 text-[17px] ${message.tone === 'ok' ? 'bg-green-50 text-green-900' : 'bg-amber-50 text-amber-900'}`}>
          {message.tone === 'ok' ? <CheckCircle2 className="mt-0.5 h-5 w-5" /> : <AlertTriangle className="mt-0.5 h-5 w-5" />}
          {message.text}
        </p>
      )}

      {family && (
        <Card>
          <CardBody className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brass/15 text-brass-dark"><Gift className="h-6 w-6" /></span>
              <div>
                <p className="font-display text-[24px] font-semibold uppercase leading-tight text-midnight">{family.householdName}</p>
                <p className={`flex items-center gap-2 font-display text-[17px] tracking-[0.08em] ${family.giftCollectedAt ? 'text-green-700' : 'text-brass-dark'}`}>
                  {family.giftCollectedAt && <CheckCircle2 className="h-5 w-5 text-green-600" aria-label="Redeemed" />}
                  {family.giftCode}
                  {family.giftCollectedAt && <span className="rounded-full bg-green-600 px-2 py-0.5 font-sans text-[12px] font-semibold uppercase tracking-wider text-white">Redeemed</span>}
                </p>
              </div>
            </div>
            <div className="text-[17px] text-midnight">
              <p><span className="font-semibold">Adults:</span> {family.adults.join(', ') || '—'}</p>
              <p className="mt-1"><span className="font-semibold">Children:</span> {family.children.join(', ') || 'none added'}</p>
            </div>
            {family.giftCollectedAt && justRedeemed ? (
              <p className="flex gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-[18px] font-semibold text-green-900">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-green-600" aria-hidden />
                Marked as redeemed. Thank you!
              </p>
            ) : family.giftCollectedAt ? (
              <p className="flex gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[18px] font-semibold text-red-800">
                <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" aria-hidden />
                <span>
                  Gift already redeemed{` on ${formatDmy(family.giftCollectedAt)}`}.
                  <span className="block font-normal">Do not issue another gift.</span>
                </span>
              </p>
            ) : family.gaps?.length ? (
              <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[17px] text-amber-900">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" aria-hidden />
                <div>
                  <p className="font-semibold">Not ready yet: this household&apos;s details are incomplete.</p>
                  <p className="mt-1">Please do not issue the gift. Ask them to add these on the website first:</p>
                  <ul className="mt-1 list-disc pl-5">
                    {family.gaps.map((g) => <li key={g}>{g}</li>)}
                  </ul>
                </div>
              </div>
            ) : (
              <>
                <p className="flex gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-[18px] font-semibold text-green-900">
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-green-600" aria-hidden />
                  Valid code, not yet redeemed.
                </p>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-midnight/15 bg-white px-4 py-3 text-[17px] text-midnight">
                  <input
                    type="checkbox"
                    className="mt-1 h-6 w-6 shrink-0 accent-green-600"
                    checked={issued}
                    onChange={(e) => setIssued(e.target.checked)}
                  />
                  <span>
                    <span className="font-semibold">Mark as redeemed</span>
                    <span className="block text-[15px] text-ink-soft">Tick only if you have handed over their gift. Otherwise leave this unchecked.</span>
                  </span>
                </label>
                <Button size="lg" onClick={markCollected} disabled={busy || !issued}>Confirm redeemed</Button>
              </>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
