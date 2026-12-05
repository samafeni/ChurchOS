'use client';

import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Gift, Home, Plus, Trash2, Users } from 'lucide-react';
import { Button, Card, CardBody, Input, Select, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { useToast } from '@/components/ui/Toast';
import { AddPartner } from '@/components/portal/AddPartner';

interface Household {
  householdName: string;
  giftCode: string | null;
  giftCollected: boolean;
  members: { firstName: string; lastName: string; role: string | null; isYou: boolean }[];
  children: { firstName: string; lastName: string; dateOfBirth: string }[];
}

interface HouseholdView {
  addressLine1: string | null;
  postcode: string | null;
  pendingPartnerInvite: string | null;
  hasDateOfBirth: boolean;
  dateOfBirth: string | null;
  maritalStatus: string | null;
  weddingAnniversary: string | null;
  household: Household | null;
  childrenAdded?: string[];
  childrenAlreadyRegistered?: string[];
}

interface ChildRow {
  key: number;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
}

const MARITAL = [
  { value: '', label: 'Prefer not to say' },
  { value: 'SINGLE', label: 'Single' },
  { value: 'MARRIED', label: 'Married' },
  { value: 'WIDOWED', label: 'Widowed' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'SEPARATED', label: 'Separated' },
];

const ROLE_LABEL: Record<string, string> = { HEAD: 'Head of household', SPOUSE: 'Partner', DEPENDENT: 'Dependant' };

const today = () => new Date().toISOString().slice(0, 10);
const isoDate = (d: string | null) => (d ? d.slice(0, 10) : '');
const ukDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

export function MyHousehold({ surname }: { surname: string }) {
  const { portalFetch } = usePortalApi();
  const [view, setView] = useState<HouseholdView | null>(null);
  const [marital, setMarital] = useState('');
  const [children, setChildren] = useState<ChildRow[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const [guardian, setGuardian] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    portalFetch<HouseholdView>('/people/me/household').then((v) => {
      setView(v);
      setMarital(v.maritalStatus ?? '');
    });
  }, [portalFetch]);

  function addChild() {
    setChildren((rows) => [...rows, { key: nextKey, firstName: '', lastName: surname, dateOfBirth: '' }]);
    setNextKey((k) => k + 1);
  }
  const updateChild = (key: number, field: keyof Omit<ChildRow, 'key'>, value: string) =>
    setChildren((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const removeChild = (key: number) => setChildren((rows) => rows.filter((r) => r.key !== key));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    const f = new FormData(event.currentTarget);
    const kids = children.filter((c) => c.firstName.trim());
    if (kids.length && !guardian) return setError('Please confirm you are the parent or guardian of the children you have added.');

    setSaving(true);
    try {
      const result = await portalFetch<HouseholdView>('/people/me/household', {
        method: 'PUT',
        body: JSON.stringify({
          addressLine1: f.get('addressLine1'),
          postcode: f.get('postcode'),
          dateOfBirth: (f.get('dateOfBirth') as string) || undefined,
          maritalStatus: marital || undefined,
          weddingAnniversary: marital === 'MARRIED' ? (f.get('weddingAnniversary') as string) || '' : undefined,
          children: kids.map(({ firstName, lastName, dateOfBirth }) => ({ firstName, lastName, dateOfBirth })),
          guardianConfirmed: guardian,
        }),
      });
      setView(result);
      setChildren([]);
      setGuardian(false);
      const added = result.childrenAdded ?? [];
      const already = result.childrenAlreadyRegistered ?? [];
      const summary = [
        'Your household has been saved.',
        added.length ? `Added ${added.join(', ')}.` : '',
        already.length ? `${already.join(', ')} ${already.length > 1 ? 'were' : 'was'} already registered.` : '',
      ]
        .filter(Boolean)
        .join(' ');
      setMessage(summary);
      toast(summary);
    } catch (err) {
      toast('Your household was not saved.', 'error');
      setError(err instanceof ApiError && err.status === 400 ? 'Please check the details, including each date of birth.' : 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!view) {
    return (
      <Card className="mt-6">
        <CardBody className="flex justify-center py-10">
          <Spinner label="Loading household" />
        </CardBody>
      </Card>
    );
  }

  const h = view.household;
  const partner = h?.members.find((m) => !m.isYou && m.role === 'SPOUSE') ?? h?.members.find((m) => !m.isYou && m.role !== 'DEPENDENT');
  const complete = !!(view.addressLine1 && view.postcode);

  return (
    <Card className="mt-6">
      <CardBody>
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-forest" aria-hidden />
          <h2 className="font-display text-[22px] font-semibold uppercase tracking-[0.01em] text-midnight">My household</h2>
        </div>
        <p className="mt-1 text-[15px] text-ink-soft">
          Family members who register with the same surname, postcode and first line of address are linked to your household automatically.
        </p>

        {h && (
          <div className="mt-5 rounded-xl border border-ivory-line bg-ivory/60 p-4">
            <p className="flex items-center gap-2 font-semibold text-midnight">
              <Home className="h-4 w-4 text-brass-dark" aria-hidden /> {h.householdName}
            </p>
            <ul className="mt-3 space-y-1.5 text-[15px] text-ink">
              {h.members.map((m, i) => (
                <li key={`m${i}`} className="flex justify-between gap-3">
                  <span>
                    {m.firstName} {m.lastName} {m.isYou && <span className="text-ink-soft">(you)</span>}
                  </span>
                  <span className="text-ink-soft">{m.role ? ROLE_LABEL[m.role] ?? m.role : 'Adult'}</span>
                </li>
              ))}
              {h.children.map((c, i) => (
                <li key={`c${i}`} className="flex justify-between gap-3">
                  <span>
                    {c.firstName} {c.lastName}
                  </span>
                  <span className="text-ink-soft">Child · born {ukDate(c.dateOfBirth)}</span>
                </li>
              ))}
            </ul>
            {h.giftCode && (
              <p className="mt-4 flex items-center gap-2 text-[15px] text-ink">
                <Gift className="h-4 w-4 text-brass-dark" aria-hidden />
                Family gift code <span className="font-mono font-semibold tracking-wider text-midnight">{h.giftCode}</span>
                <span className="text-ink-soft">{h.giftCollected ? '· collected' : '· show the protocol team on Sunday'}</span>
              </p>
            )}
          </div>
        )}

        {!complete && (
          <p className="mt-5 rounded-md border border-brass/40 bg-brass-light/20 px-4 py-3 text-[15px] text-midnight">
            Add your address to link your household and family.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
            <Input name="addressLine1" label="First line of address" defaultValue={view.addressLine1 ?? ''} required autoComplete="address-line1" />
            <Input name="postcode" label="Postcode" defaultValue={view.postcode ?? ''} required autoComplete="postal-code" />
          </div>

          {view.hasDateOfBirth ? null : (
            <div className="sm:max-w-[240px]">
              <Input name="dateOfBirth" label="Your date of birth" type="date" max={today()} />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Marital status" options={MARITAL} value={marital} onChange={(e) => setMarital(e.target.value)} />
            {marital === 'MARRIED' && (
              <Input name="weddingAnniversary" label="Wedding anniversary" type="date" max={today()} defaultValue={isoDate(view.weddingAnniversary)} />
            )}
          </div>

          {h && (
            <AddPartner
              surname={surname}
              partnerName={partner ? `${partner.firstName} ${partner.lastName}` : null}
              pendingInvite={view.pendingPartnerInvite}
              onChanged={(v) => setView(v as HouseholdView)}
            />
          )}

          <fieldset className="flex flex-col gap-3">
            <legend className="text-[15px] font-medium text-midnight">Children under 18</legend>
            {children.map((c, i) => (
              <div key={c.key} className="rounded-xl border border-ivory-line p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-[16px] font-semibold uppercase tracking-[0.04em] text-forest">Child {i + 1}</span>
                  <button type="button" onClick={() => removeChild(c.key)} className="flex items-center gap-1.5 text-[14px] font-medium text-red-700 hover:underline">
                    <Trash2 className="h-4 w-4" aria-hidden /> Remove
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="First name" value={c.firstName} onChange={(e) => updateChild(c.key, 'firstName', e.target.value)} required />
                  <Input label="Surname" value={c.lastName} onChange={(e) => updateChild(c.key, 'lastName', e.target.value)} required />
                  <div className="sm:max-w-[240px]">
                    <Input label="Date of birth" type="date" max={today()} value={c.dateOfBirth} onChange={(e) => updateChild(c.key, 'dateOfBirth', e.target.value)} required />
                  </div>
                </div>
              </div>
            ))}
            <button type="button" onClick={addChild} className="flex w-fit items-center gap-2 text-[15px] font-semibold text-forest hover:underline">
              <Plus className="h-4 w-4" aria-hidden /> {children.length ? 'Add another child' : 'Add a child'}
            </button>
            {children.length > 0 && (
              <label className="flex items-start gap-2 text-[15px] text-ink">
                <input type="checkbox" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} className="mt-1 h-4 w-4 rounded border-ink/30" />
                I am the parent or legal guardian of the children I have added.
              </label>
            )}
          </fieldset>

          {error && <p className="text-[15px] text-red-700">{error}</p>}
          {message && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-forest/10 px-3 py-2 text-[16px] font-medium text-forest">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden /> {message}
            </p>
          )}
          <Button type="submit" intent="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save household'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
