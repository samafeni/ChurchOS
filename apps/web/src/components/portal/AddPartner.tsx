'use client';

import { useState } from 'react';
import { Heart, MailCheck, UserPlus } from 'lucide-react';
import { Button, Input } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { isValidPhone, PHONE_ERROR } from '@/lib/phone';

interface Props {
  surname: string;
  partnerName: string | null;
  pendingInvite: string | null;
  onChanged: (view: unknown) => void;
}

// "Add your partner": the person filling in the household adds their
// partner first, then the children. Sits inside the household form, so it
// uses its own button rather than a nested form.
export function AddPartner({ surname, partnerName, pendingInvite, onChanged }: Props) {
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ firstName: '', lastName: surname, email: '', phone: '', dateOfBirth: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((cur) => ({ ...cur, [k]: e.target.value }));

  if (partnerName) {
    return (
      <p className="flex items-center gap-2 text-[15px] text-ink">
        <Heart className="h-4 w-4 text-brass-dark" aria-hidden /> Partner: <strong>{partnerName}</strong>
      </p>
    );
  }
  if (pendingInvite) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-ivory px-3 py-2 text-[15px] text-ink">
        <MailCheck className="h-4 w-4 text-forest" aria-hidden /> Invitation sent to <strong>{pendingInvite}</strong>. They join once they agree by email.
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-fit items-center gap-2 text-[15px] font-semibold text-forest hover:underline">
        <UserPlus className="h-4 w-4" aria-hidden /> Add your partner
      </button>
    );
  }

  async function add() {
    setError(null);
    if (!f.firstName.trim() || !f.lastName.trim() || !f.email.trim()) return setError("Please add your partner's name and email.");
    if (!isValidPhone(f.phone)) return setError(PHONE_ERROR);
    setBusy(true);
    try {
      const r = await portalFetch<{ result: 'ADDED' | 'INVITED' | 'ALREADY' }>('/people/me/household/partner', {
        method: 'POST',
        body: JSON.stringify({ ...f, dateOfBirth: f.dateOfBirth || undefined }),
      });
      toast(
        r.result === 'INVITED'
          ? `${f.firstName} already has an account, so we've emailed them to agree to join your household.`
          : `${f.firstName} has been added to your household.`,
      );
      setOpen(false);
      onChanged(r);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? err.detail || 'Please check the details.' : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-ivory-line p-4">
      <p className="mb-3 font-display text-[16px] font-semibold uppercase tracking-[0.04em] text-forest">Your partner</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="First name" value={f.firstName} onChange={set('firstName')} autoComplete="off" />
        <Input label="Surname" value={f.lastName} onChange={set('lastName')} autoComplete="off" />
        <Input label="Email" type="email" value={f.email} onChange={set('email')} autoComplete="off" />
        <Input label="Phone" type="tel" value={f.phone} onChange={set('phone')} autoComplete="off" />
        <div className="sm:max-w-[240px]">
          <Input label="Date of birth (optional)" type="date" value={f.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={set('dateOfBirth')} />
        </div>
      </div>
      <p className="mt-3 text-[14px] text-ink-soft">We&apos;ll email your partner to let them know. If they already have an account, they join once they agree.</p>
      {error && <p className="mt-2 text-[15px] text-red-700">{error}</p>}
      <div className="mt-3 flex gap-2">
        <Button type="button" intent="primary" onClick={add} disabled={busy}>
          {busy ? 'Adding…' : 'Add partner'}
        </Button>
        <Button type="button" intent="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
