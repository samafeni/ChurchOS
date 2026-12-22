'use client';

import { useConfirm } from '@/components/ui/ConfirmDialog';
import { HouseholdSizeChoice } from '@/components/forms/HouseholdSizeChoice';
import { useEffect, useState } from 'react';
import { formatDmy } from '@/lib/format';
import { AlertTriangle, CheckCircle2, Crown, Gift, Heart, Mail, Pencil, Phone, Plus, Trash2, UserPlus, Users, Baby } from 'lucide-react';
import { Button, Card, CardBody, Input, Select, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { useToast } from '@/components/ui/Toast';
import { HouseholdTree, Selected, ageOf } from '@/components/portal/HouseholdTree';
import { isValidPhone, PHONE_ERROR } from '@/lib/phone';
import { cn } from '@/lib/utils';

interface Member {
  id: string;
  firstName: string;
  lastName: string;
  role: string | null;
  isYou: boolean;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  photoUrl: string | null;
  hasAccount: boolean;
  hasDateOfBirth?: boolean;
}
interface Child {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  maritalStatus?: string | null;
}

// Required for everyone, children included (church decision 22/12/2026).
const GENDER_CHOICES = [
  { value: '', label: 'Choose…' },
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
];
const MARITAL_CHOICES = [
  { value: '', label: 'Choose…' },
  { value: 'SINGLE', label: 'Single' },
  { value: 'MARRIED', label: 'Married' },
  { value: 'WIDOWED', label: 'Widowed' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'SEPARATED', label: 'Separated' },
];
interface Household {
  householdName: string;
  giftCode: string | null;
  giftCollected: boolean;
  giftCollectedAt?: string | null;
  expectedSize: number | null;
  addedCount: number;
  complete: boolean;
  gaps?: string[];
  members: Member[];
  invited: { firstName: string; lastName: string }[];
  children: Child[];
}
interface HouseholdView {
  addressLine1: string | null;
  postcode: string | null;
  townCity: string | null;
  country: string | null;
  hasDateOfBirth: boolean;
  dateOfBirth: string | null;
  maritalStatus: string | null;
  weddingAnniversary: string | null;
  household: Household | null;
  result?: 'ADDED' | 'INVITED' | 'ALREADY';
}

const ROLE: Record<string, string> = { HEAD: 'Head of household', SPOUSE: 'Partner', DEPENDENT: 'Adult family member' };

const today = () => new Date().toISOString().slice(0, 10);
const isoDate = (d: string | null) => (d ? d.slice(0, 10) : '');
const ukDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const errText = (err: unknown, fallback: string) => (err instanceof ApiError && err.detail ? err.detail : fallback);

// My household: first "how many people live with you?", then a picture of
// everyone added so far with a space for each person still to add. When
// everyone is in, the family welcome gift code appears.
export function MyHousehold({ surname, onSaved }: { surname: string; onSaved?: () => void }) {
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const [view, setView] = useState<HouseholdView | null>(null);
  const [selected, setSelected] = useState<Selected>(null);
  const [size, setSize] = useState<number | null>(null);
  const [editingSize, setEditingSize] = useState(false);
  const [editNow, setEditNow] = useState(false);

  useEffect(() => {
    portalFetch<HouseholdView>('/people/me/household').then((v) => {
      setView(v);
      setSize(v.household?.expectedSize ?? null);
    });
  }, [portalFetch]);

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
  const hasAddress = !!(view.addressLine1 && (view.postcode || view.country) && h);
  const expected = h?.expectedSize ?? null;
  const remaining = expected ? Math.max(0, expected - (h?.addedCount ?? 0)) : 0;
  const askSize = hasAddress && (expected === null || editingSize);

  async function saveSize(n: number) {
    setSize(n);
    try {
      const v = await portalFetch<HouseholdView>('/people/me/household/size', { method: 'PUT', body: JSON.stringify({ size: n }) });
      setView(v);
      setEditingSize(false);
      toast(v.household?.giftCode && !h?.giftCode ? 'Everyone is in. Your family welcome gift code is ready!' : 'Saved.');
      onSaved?.();
    } catch (err) {
      toast(errText(err, 'That was not saved. Please try again.'), 'error');
    }
  }

  const adults = [
    ...(h?.members ?? []).sort((a, b) => Number(b.isYou) - Number(a.isYou) || (a.role === 'SPOUSE' ? -1 : 1)),
  ];
  const treeAdults = [
    ...adults.map((m) => ({ id: m.id, firstName: m.firstName, lastName: m.lastName, role: m.role, isYou: m.isYou, photoUrl: m.photoUrl })),
    ...(h?.invited ?? []).map((p, i) => ({ id: `invite-${i}`, firstName: p.firstName, lastName: p.lastName, role: null, isYou: false, photoUrl: null, pending: true })),
  ];
  const iAmHead = (h?.members ?? []).some((m) => m.isYou && m.role === 'HEAD') || !(h?.members ?? []).some((m) => m.role === 'HEAD');
  const selAdult = selected?.kind === 'adult' ? adults.find((m) => m.id === selected.id) : undefined;
  const selInvite = selected?.kind === 'adult' && selected.id.startsWith('invite-') ? h?.invited[Number(selected.id.slice(7))] : undefined;
  const selChild = selected?.kind === 'child' ? h?.children.find((c) => c.id === selected.id) : undefined;

  const updated = (v: HouseholdView, msg: string) => {
    setView(v);
    setSelected(null);
    setEditNow(false);
    toast(v.household?.giftCode && !h?.giftCode ? `${msg} Everyone is in: your family welcome gift code is ready!` : msg);
  };

  return (
    <Card className="mt-6">
      <CardBody className="flex flex-col gap-5">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-forest" aria-hidden />
            <h2 className="font-display text-[22px] font-semibold uppercase tracking-[0.01em] text-midnight">My household</h2>
          </div>
          <p className="mt-1 text-[15px] text-ink-soft">Everyone who lives with you. Tap a person to see or change their details.</p>
        </div>

        {!hasAddress && (
          <p className="rounded-xl border border-brass/40 bg-brass/5 p-4 text-[15px] text-ink">
            Add your <a href="#home-address" className="font-semibold text-forest hover:underline">home address above</a> and press Save. Then you can add everyone who lives with you.
          </p>
        )}

        {/* 1. How many people? */}
        {askSize && <SizePicker value={size ?? (h?.addedCount || null)} onPick={saveSize} onCancel={editingSize ? () => setEditingSize(false) : undefined} />}

        {/* 2. The picture, with everyone in it */}
        {h && hasAddress && !editingSize && (
          <div className="rounded-2xl bg-ivory/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-midnight">{h.householdName}</p>
              {expected !== null && (
                <button type="button" onClick={() => setEditingSize(true)} className="text-[14px] font-medium text-forest hover:underline">
                  {expected} {expected === 1 ? 'person' : 'people'} · change
                </button>
              )}
            </div>
            {expected !== null && <Progress added={h.addedCount} expected={expected} />}
            <HouseholdTree
              adults={treeAdults}
              children={h.children}
              remaining={expected === null ? 1 : Math.max(0, remaining - (h.invited?.length ?? 0))}
              selected={selected}
              onSelect={(s) => {
                setEditNow(false);
                setSelected(s);
              }}
            />

            {selected?.kind === 'empty' && <AddSomeone surname={surname} view={view} onDone={updated} onCancel={() => setSelected(null)} />}
            {selAdult && <AdultDetails key={selAdult.id} m={selAdult} iAmHead={iAmHead} startEditing={editNow} onDone={updated} onCancel={() => setSelected(null)} />}
            {selInvite && (
              <p className="rounded-xl bg-white p-4 text-[15px] text-ink">
                We&apos;ve emailed <strong>{selInvite.firstName}</strong> to agree to join your household. They appear here once they do.
              </p>
            )}
            {selChild && <ChildDetails key={selChild.id} child={selChild} startEditing={editNow} onDone={updated} onCancel={() => setSelected(null)} />}

            <PeopleList
              adults={adults}
              children={h.children}
              invited={h.invited}
              onEdit={(s) => {
                setEditNow(true);
                setSelected(s);
              }}
              onAdd={() => {
                setEditNow(false);
                setSelected({ kind: 'empty' });
              }}
            />

            {!!h.gaps?.length && !h.giftCollected && <RecordIncomplete gaps={h.gaps} members={h.members} />}
            {expected !== null && <GiftStatus h={h} remaining={remaining} />}
          </div>
        )}

      </CardBody>
    </Card>
  );
}

function SizePicker({ value, onPick, onCancel }: { value: number | null; onPick: (n: number) => void; onCancel?: () => void }) {
  const [n, setN] = useState(value ?? 1);
  return (
    <div className="rounded-2xl border border-brass/40 bg-brass/5 p-4">
      <p className="text-[17px] font-semibold text-midnight">How many people live in your household, including you?</p>
      <p className="mt-0.5 text-[14px] text-ink-soft">Adults and children. We&apos;ll know your household is complete once everyone is added.</p>
      <div className="mt-3">
        <HouseholdSizeChoice value={n} onChange={setN} />
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="button" intent="primary" size="sm" onClick={() => onPick(n)}>
          {n === 1 ? 'Just me' : `${n} people`}
        </Button>
        {onCancel && (
          <Button type="button" intent="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}

function Progress({ added, expected }: { added: number; expected: number }) {
  const pct = Math.min(100, Math.round((added / Math.max(1, expected)) * 100));
  return (
    <div className="mt-2">
      <div className="h-2 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-forest transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[13px] text-ink-soft">
        {Math.min(added, expected)} of {expected} added
      </p>
    </div>
  );
}

// Shown while anything required is missing from the household's record.
function RecordIncomplete({ gaps, members }: { gaps: string[]; members: Member[] }) {
  const ownAccount = members.filter((m) => !m.isYou && m.hasAccount && m.hasDateOfBirth === false).map((m) => m.firstName);
  return (
    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-[15px] text-amber-900">
      <p className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden /> Your household record is not complete yet
      </p>
      <p className="mt-1">
        The church keeps a complete, accurate record for every household, as data protection law (UK GDPR) expects.
        Please add the details below. Your family welcome gift code will appear here once everything is complete.
      </p>
      <ul className="mt-2 list-disc pl-5 font-medium">
        {gaps.map((g) => <li key={g}>{g}</li>)}
      </ul>
      <p className="mt-2 text-[14px]">
        Your own details are in the form above. Tap <strong>Edit</strong> next to anyone else in the list below to add theirs.
        {ownAccount.length > 0 && <> {ownAccount.join(' and ')} {ownAccount.length === 1 ? 'has' : 'have'} their own account, so they need to add their date of birth in their own profile.</>}
      </p>
    </div>
  );
}

function GiftStatus({ h, remaining }: { h: Household; remaining: number }) {
  if (h.giftCode && h.giftCollected) {
    return (
      <div className="mt-3 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-3 text-[15px] text-green-900">
        <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-green-600" aria-label="Redeemed" />
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[17px] font-semibold tracking-wider">{h.giftCode}</span>
            <span className="rounded-full bg-green-600 px-2 py-0.5 text-[12px] font-semibold uppercase tracking-wider text-white">Redeemed</span>
          </p>
          <p className="mt-0.5">
            Your family has redeemed its welcome gift{h.giftCollectedAt ? ` on ${formatDmy(h.giftCollectedAt)}` : ''}. Thank you!
          </p>
        </div>
      </div>
    );
  }
  if (h.giftCode) {
    return (
      <p className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-[15px] text-ink">
        <Gift className="h-5 w-5 text-brass-dark" aria-hidden />
        Family welcome gift code <span className="font-mono text-[17px] font-semibold tracking-wider text-midnight">{h.giftCode}</span>
        <span className="text-ink-soft">· show the protocol team on Sunday</span>
      </p>
    );
  }
  if (remaining <= 0 && h.gaps?.length) return null;
  // Invited adults only count once they have accepted.
  const waiting = h.invited.map((p) => p.firstName);
  const toAdd = Math.max(0, remaining - waiting.length);
  return (
    <p className="mt-3 flex items-center gap-2 rounded-xl bg-white p-3 text-[15px] text-ink">
      <Gift className="h-5 w-5 shrink-0 text-brass-dark" aria-hidden />
      <span>
        {toAdd > 0 && <>Add {toAdd} more {toAdd === 1 ? 'person' : 'people'} to receive your family welcome gift.</>}
        {toAdd > 0 && waiting.length > 0 && ' '}
        {waiting.length > 0 && (
          <>
            Your gift code will be ready once {waiting.join(' and ')} {waiting.length === 1 ? 'accepts their' : 'accept their'} invitation to join your household.
          </>
        )}
      </span>
    </p>
  );
}

// One adult in the household. Adults without their own account can be
// corrected here; anyone but you can be taken out of the household.
function AdultDetails({ m, iAmHead, startEditing, onDone, onCancel }: { m: Member; iAmHead: boolean; startEditing: boolean; onDone: (v: HouseholdView, msg: string) => void; onCancel: () => void }) {
  const ask = useConfirm();
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const canEdit = !m.isYou && !m.hasAccount;
  const [edit, setEdit] = useState(startEditing && canEdit);
  const [f, setF] = useState({ firstName: m.firstName, lastName: m.lastName, email: m.email ?? '', phone: m.phone ?? '', dateOfBirth: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((c) => ({ ...c, [k]: e.target.value }));

  async function save() {
    if (f.phone && !isValidPhone(f.phone)) return toast(PHONE_ERROR, 'error');
    setBusy(true);
    try {
      if (!m.hasDateOfBirth && !f.dateOfBirth) return toast(`Please add ${f.firstName}'s date of birth.`, 'error');
      const v = await portalFetch<HouseholdView>(`/people/me/household/members/${m.id}`, { method: 'PATCH', body: JSON.stringify({ ...f, dateOfBirth: f.dateOfBirth || undefined }) });
      onDone(v, `${f.firstName}'s details have been saved.`);
    } catch (err) {
      toast(errText(err, 'Not saved. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  }
  async function makeHead() {
    if (!window.confirm(`Make ${m.firstName} head of household? You will no longer be the head.`)) return;
    try {
      const v = await portalFetch<HouseholdView>(`/people/me/household/members/${m.id}/make-head`, { method: 'POST' });
      onDone(v, `${m.firstName} is now head of household.`);
    } catch (err) {
      toast(errText(err, 'Not changed. Please try again.'), 'error');
    }
  }
  async function remove() {
    if (!(await ask({ title: `Take ${m.firstName} out of your household?`, impact: [`${m.firstName} will no longer be linked to your household or appear in your family tree.`, "They stay on the church's records with their own account."], confirmLabel: 'Remove from household' }))) return;
    try {
      const v = await portalFetch<HouseholdView>(`/people/me/household/members/${m.id}`, { method: 'DELETE' });
      onDone(v, `${m.firstName} is no longer in your household.`);
    } catch (err) {
      toast(errText(err, 'Not removed. Please try again.'), 'error');
    }
  }

  if (edit) {
    return (
      <div className="mt-2 flex flex-col gap-3 rounded-xl bg-white p-4">
        <p className="font-semibold text-midnight">Change {m.firstName}&apos;s details</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="First name" value={f.firstName} onChange={set('firstName')} />
          <Input label="Surname" value={f.lastName} onChange={set('lastName')} />
          <Input label="Email" type="email" value={f.email} onChange={set('email')} />
          <Input label="Phone" type="tel" value={f.phone} onChange={set('phone')} />
          <Input label={m.hasDateOfBirth ? 'Date of birth (already added; fill in only to change it)' : 'Date of birth'} type="date" max={today()} value={f.dateOfBirth} onChange={set('dateOfBirth')} />
        </div>
        <div className="flex gap-2">
          <Button size="sm" intent="primary" onClick={save} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
          <Button size="sm" intent="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-2 rounded-xl bg-white p-4 text-[15px] text-ink">
      <p className="text-[17px] font-semibold text-midnight">
        {m.firstName} {m.lastName} <span className="text-[14px] font-normal text-ink-soft">· {m.isYou ? 'You' : m.role ? ROLE[m.role] ?? 'Adult' : 'Adult'}</span>
      </p>
      {m.email && (
        <p className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-ink-soft" aria-hidden /> {m.email}
        </p>
      )}
      {m.phone && (
        <p className="flex items-center gap-2">
          <Phone className="h-4 w-4 text-ink-soft" aria-hidden /> {m.phone}
        </p>
      )}
      {m.isYou && m.dateOfBirth && <p>Born {ukDate(m.dateOfBirth)}</p>}
      {m.hasDateOfBirth === false && <p className="font-semibold text-amber-800">Date of birth still needed</p>}
      <p className="text-[14px] text-ink-soft">
        {m.isYou
          ? 'Change your own details in the form above.'
          : m.hasAccount
            ? `${m.firstName} has their own account and keeps their own details up to date.`
            : `${m.firstName} hasn't set up their account yet, so you can correct their details.`}
      </p>
      {!m.isYou && (
        <div className="flex flex-wrap gap-2">
          {iAmHead && m.role !== 'HEAD' && (
            <Button size="sm" intent="secondary" onClick={makeHead}>
              <Crown className="mr-1.5 h-4 w-4" aria-hidden /> Make head of household
            </Button>
          )}
          {canEdit && (
            <Button size="sm" intent="secondary" onClick={() => setEdit(true)}>
              <Pencil className="mr-1.5 h-4 w-4" aria-hidden /> Edit
            </Button>
          )}
          <Button size="sm" intent="ghost" onClick={remove}>
            <Trash2 className="mr-1.5 h-4 w-4" aria-hidden /> Remove from household
          </Button>
        </div>
      )}
    </div>
  );
}

// Everyone in the household as a plain list, each with Edit and Remove.
function PeopleList({
  adults,
  children,
  invited,
  onEdit,
  onAdd,
}: {
  adults: Member[];
  children: Child[];
  invited: { firstName: string; lastName: string }[];
  onEdit: (s: Selected) => void;
  onAdd: () => void;
}) {
  const row = 'flex items-center justify-between gap-3 border-b border-ivory-line py-2.5 last:border-0';
  const btn = 'flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[14px] font-medium text-forest hover:bg-forest/10';
  return (
    <div className="mt-4 rounded-xl bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-midnight">Everyone in your household</p>
        <button type="button" onClick={onAdd} className={btn}>
          <Plus className="h-4 w-4" aria-hidden /> Add someone
        </button>
      </div>
      <ul className="mt-1">
        {adults.map((m) => (
          <li key={m.id} className={row}>
            <span className="min-w-0">
              <span className="block truncate font-medium text-midnight">
                {m.firstName} {m.lastName}
              </span>
              <span className="block text-[13px] text-ink-soft">{m.isYou ? 'You' : m.role ? ROLE[m.role] ?? 'Adult' : 'Adult'}</span>
            </span>
            {!m.isYou && (
              <button type="button" onClick={() => onEdit({ kind: 'adult', id: m.id })} className={btn} aria-label={`Edit or remove ${m.firstName}`}>
                <Pencil className="h-4 w-4" aria-hidden /> Edit
              </button>
            )}
          </li>
        ))}
        {invited.map((p, i) => (
          <li key={`inv-${i}`} className={row}>
            <span>
              <span className="block font-medium text-midnight">
                {p.firstName} {p.lastName}
              </span>
              <span className="block text-[13px] text-ink-soft">Invited, waiting for them to agree</span>
            </span>
          </li>
        ))}
        {children.map((c) => (
          <li key={c.id} className={row}>
            <span>
              <span className="block font-medium text-midnight">
                {c.firstName} {c.lastName}
              </span>
              <span className="block text-[13px] text-ink-soft">Child, {ageOf(c.dateOfBirth)}</span>
            </span>
            <button type="button" onClick={() => onEdit({ kind: 'child', id: c.id })} className={btn} aria-label={`Edit or remove ${c.firstName}`}>
              <Pencil className="h-4 w-4" aria-hidden /> Edit
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChildDetails({ child, startEditing, onDone, onCancel }: { child: Child; startEditing: boolean; onDone: (v: HouseholdView, msg: string) => void; onCancel: () => void }) {
  const ask = useConfirm();
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const [edit, setEdit] = useState(startEditing);
  const needsGender = !child.gender || child.gender === 'NOT_SPECIFIED';
  const needsMarital = !child.maritalStatus;
  const [f, setF] = useState({ firstName: child.firstName, lastName: child.lastName, dateOfBirth: isoDate(child.dateOfBirth), gender: '', maritalStatus: needsMarital ? 'SINGLE' : '' });
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      if (needsGender && !f.gender) throw new Error(`Please choose ${f.firstName}'s gender.`);
      const v = await portalFetch<HouseholdView>(`/people/me/household/children/${child.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...f, gender: f.gender || undefined, maritalStatus: f.maritalStatus || undefined }),
      });
      onDone(v, `${f.firstName}'s details have been saved.`);
    } catch (err) {
      toast(err instanceof Error && !(err instanceof ApiError) ? err.message : errText(err, 'Not saved. Please try again.'), 'error');
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!(await ask({ title: `Remove ${child.firstName} from your household?`, impact: `${child.firstName}'s record (name, date of birth and Sunday School details) will be deleted.`, confirmLabel: 'Remove child' }))) return;
    try {
      const v = await portalFetch<HouseholdView>(`/people/me/household/children/${child.id}`, { method: 'DELETE' });
      onDone(v, `${child.firstName} has been removed.`);
    } catch (err) {
      toast(errText(err, 'Not removed. Please try again.'), 'error');
    }
  }

  if (!edit) {
    return (
      <div className="mt-2 flex flex-col gap-2 rounded-xl bg-white p-4 text-[15px] text-ink">
        <p className="text-[17px] font-semibold text-midnight">
          {child.firstName} {child.lastName} <span className="text-[14px] font-normal text-ink-soft">· Child, {ageOf(child.dateOfBirth)}</span>
        </p>
        <p>Born {ukDate(child.dateOfBirth)}</p>
        <div className="flex gap-2">
          <Button size="sm" intent="secondary" onClick={() => setEdit(true)}>
            <Pencil className="mr-1.5 h-4 w-4" aria-hidden /> Edit
          </Button>
          <Button size="sm" intent="ghost" onClick={remove}>
            <Trash2 className="mr-1.5 h-4 w-4" aria-hidden /> Remove
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-xl bg-white p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="First name" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
        <Input label="Surname" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
        <Input label="Date of birth" type="date" max={today()} value={f.dateOfBirth} onChange={(e) => setF({ ...f, dateOfBirth: e.target.value })} />
        {needsGender && <Select label="Gender" options={GENDER_CHOICES} value={f.gender} onChange={(e) => setF({ ...f, gender: e.target.value })} required />}
        {needsMarital && <Select label="Marital status" options={MARITAL_CHOICES} value={f.maritalStatus} onChange={(e) => setF({ ...f, maritalStatus: e.target.value })} required />}
      </div>
      <div className="flex gap-2">
        <Button size="sm" intent="primary" onClick={save} disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
        <Button size="sm" intent="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

// "Who would you like to add?" Partner, another adult, or a child.
function AddSomeone({ surname, view, onDone, onCancel }: { surname: string; view: HouseholdView; onDone: (v: HouseholdView, msg: string) => void; onCancel: () => void }) {
  const { portalFetch } = usePortalApi();
  const hasPartner = !!view.household?.members.some((m) => m.role === 'SPOUSE') || !!view.household?.invited.length;
  const [kind, setKind] = useState<'PARTNER' | 'OTHER' | 'CHILD' | null>(null);
  const [f, setF] = useState({ firstName: '', lastName: surname, email: '', phone: '', dateOfBirth: '', gender: '', maritalStatus: '' });
  const [guardian, setGuardian] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((c) => ({ ...c, [k]: e.target.value }));

  async function add() {
    setError(null);
    if (!f.firstName.trim() || !f.lastName.trim()) return setError('Please add their name.');
    if (!f.gender) return setError('Please choose male or female.');
    if (!f.maritalStatus) return setError('Please choose their marital status.');
    setBusy(true);
    try {
      if (kind === 'CHILD') {
        if (!f.dateOfBirth) throw new Error('Please add their date of birth.');
        if (!guardian) throw new Error('Please confirm you are their parent or guardian.');
        const v = await portalFetch<HouseholdView>('/people/me/household', {
          method: 'PUT',
          body: JSON.stringify({
            addressLine1: view.addressLine1,
            postcode: view.postcode || undefined,
            townCity: view.townCity || undefined,
            country: view.country || undefined,
            children: [{ firstName: f.firstName, lastName: f.lastName, dateOfBirth: f.dateOfBirth, gender: f.gender, maritalStatus: f.maritalStatus }],
            guardianConfirmed: true,
          }),
        });
        onDone(v, `${f.firstName} has been added.`);
      } else {
        if (!f.email.trim()) throw new Error('Please add their email.');
        if (!f.dateOfBirth) throw new Error('Please add their date of birth.');
        if (!isValidPhone(f.phone)) throw new Error(PHONE_ERROR);
        const v = await portalFetch<HouseholdView>('/people/me/household/partner', {
          method: 'POST',
          body: JSON.stringify({ ...f, dateOfBirth: f.dateOfBirth || undefined, relationship: kind }),
        });
        onDone(v, v.result === 'INVITED' ? `${f.firstName} already has an account, so we've emailed them to agree to join.` : `${f.firstName} has been added and we've let them know.`);
      }
    } catch (err) {
      setError(err instanceof Error && !(err instanceof ApiError) ? err.message : errText(err, 'Not added. Please check the details.'));
    } finally {
      setBusy(false);
    }
  }

  if (!kind) {
    const options = [
      ...(!hasPartner ? [{ k: 'PARTNER' as const, icon: Heart, label: 'My partner', sub: 'Husband, wife or partner' }] : []),
      { k: 'CHILD' as const, icon: Baby, label: 'A child', sub: 'Under 18' },
      { k: 'OTHER' as const, icon: UserPlus, label: 'Another adult', sub: 'Grown-up child, parent, relative' },
    ];
    return (
      <div className="mt-2 rounded-xl bg-white p-4">
        <p className="font-semibold text-midnight">Who would you like to add?</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {options.map((o) => (
            <button key={o.k} type="button" onClick={() => { setKind(o.k); setF((c) => ({ ...c, maritalStatus: o.k === 'PARTNER' ? 'MARRIED' : o.k === 'CHILD' ? 'SINGLE' : '' })); }} className="flex items-center gap-3 rounded-xl border border-ivory-line p-3 text-left hover:border-brass">
              <o.icon className="h-6 w-6 shrink-0 text-forest" aria-hidden />
              <span>
                <span className="block font-semibold text-midnight">{o.label}</span>
                <span className="block text-[13px] text-ink-soft">{o.sub}</span>
              </span>
            </button>
          ))}
        </div>
        <button type="button" onClick={onCancel} className="mt-3 text-[14px] text-ink-soft hover:text-midnight">
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-col gap-3 rounded-xl bg-white p-4">
      <p className="font-semibold text-midnight">{kind === 'PARTNER' ? 'Your partner' : kind === 'CHILD' ? 'A child' : 'Another adult'}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="First name" value={f.firstName} onChange={set('firstName')} />
        <Input label="Surname" value={f.lastName} onChange={set('lastName')} />
        {kind !== 'CHILD' && <Input label="Email" type="email" value={f.email} onChange={set('email')} />}
        {kind !== 'CHILD' && <Input label="Phone" type="tel" value={f.phone} onChange={set('phone')} />}
        <Input label="Date of birth" type="date" max={today()} value={f.dateOfBirth} onChange={set('dateOfBirth')} />
        <Select label="Gender" options={GENDER_CHOICES} value={f.gender} onChange={(e) => setF((c) => ({ ...c, gender: e.target.value }))} required />
        <Select label="Marital status" options={MARITAL_CHOICES} value={f.maritalStatus} onChange={(e) => setF((c) => ({ ...c, maritalStatus: e.target.value }))} required />
      </div>
      {kind === 'CHILD' ? (
        <label className="flex items-start gap-2 text-[15px] text-ink">
          <input type="checkbox" checked={guardian} onChange={(e) => setGuardian(e.target.checked)} className="mt-1 h-4 w-4 rounded border-ink/30" />
          I am their parent or legal guardian.
        </label>
      ) : (
        <p className="text-[14px] text-ink-soft">We&apos;ll email them to let them know. If they already have an account, they join once they agree.</p>
      )}
      {error && <p className="text-[15px] text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button size="sm" intent="primary" onClick={add} disabled={busy}>
          {busy ? 'Adding…' : 'Add'}
        </Button>
        <Button size="sm" intent="ghost" onClick={() => setKind(null)}>
          Back
        </Button>
      </div>
    </div>
  );
}
