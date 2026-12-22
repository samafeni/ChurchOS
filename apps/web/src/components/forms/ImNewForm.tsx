'use client';

import { HouseholdSizeChoice } from './HouseholdSizeChoice';
import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { Gift, Plus, Trash2, CheckCircle2, Info } from 'lucide-react';
import { Button, Input, Select, Card, CardBody } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '@/lib/phone';
import { PostcodeLookup } from '@/components/forms/PostcodeLookup';
import { church } from '@churchos/church-config';

// Smart family form. Two entry points (spec §4.2):
// - Online (/im-new): name, contact, address, how heard, local to the town?
// - In-church QR (?visit=sunday): name, contact, address, gender, visit type
// Families are matched quietly on the server (surname + postcode + first
// line of address); nothing about anyone else is ever shown here.

interface ChildRow {
  key: number;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  maritalStatus: string;
}

interface AdultRow {
  key: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  relationship: 'PARTNER' | 'OTHER';
  gender: string;
  maritalStatus: string;
}

const GENDERS = [
  { value: '', label: 'Choose…' },
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
];
const MARITAL = [
  { value: '', label: 'Choose…' },
  { value: 'SINGLE', label: 'Single' },
  { value: 'MARRIED', label: 'Married' },
  { value: 'WIDOWED', label: 'Widowed' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'SEPARATED', label: 'Separated' },
];

interface RegistrationResult {
  firstName: string;
  status: 'REGISTERED' | 'UPDATED' | 'ALREADY_REGISTERED';
  giftCode?: string | null;
  householdRemaining?: number;
  adultsAdded?: string[];
  adultsInvited?: string[];
  giftAlreadyCollected?: boolean;
  childrenAdded?: string[];
  childrenAlreadyRegistered?: string[];
}

const today = () => new Date().toISOString().slice(0, 10);

export function ImNewForm({ isInChurch, referralCode }: { isInChurch: boolean; referralCode?: string }) {
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [surname, setSurname] = useState('');
  const [children, setChildren] = useState<ChildRow[]>([]);
  const [adults, setAdults] = useState<AdultRow[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const [size, setSize] = useState<number | null>(null);
  const others = (size ?? 1) - 1;
  const entered = adults.filter((a) => a.firstName.trim()).length + children.filter((c) => c.firstName.trim()).length;

  function addAdult(relationship: 'PARTNER' | 'OTHER') {
    setAdults((rows) => [...rows, { key: nextKey, firstName: '', lastName: surname, email: '', phone: '', relationship, gender: '', maritalStatus: relationship === 'PARTNER' ? 'MARRIED' : '' }]);
    setNextKey((k) => k + 1);
  }
  function updateAdult(key: number, field: keyof Omit<AdultRow, 'key'>, value: string) {
    setAdults((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }
  const removeAdult = (key: number) => setAdults((rows) => rows.filter((r) => r.key !== key));

  function addChild() {
    setChildren((rows) => [...rows, { key: nextKey, firstName: '', lastName: surname, dateOfBirth: '', gender: '', maritalStatus: 'SINGLE' }]);
    setNextKey((k) => k + 1);
  }
  function updateChild(key: number, field: keyof Omit<ChildRow, 'key'>, value: string) {
    setChildren((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }
  function removeChild(key: number) {
    setChildren((rows) => rows.filter((r) => r.key !== key));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    if (!size) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return setError('Please tell us how many people live in your household.');
    }
    if (!isValidPhone(formData.get('phone'))) {
      return setError(PHONE_ERROR);
    }
    const grown = adults.filter((a) => a.firstName.trim());
    for (const a of grown) {
      if (!a.email.trim()) return setError(`Please add ${a.firstName}'s email.`);
      if (!isValidPhone(a.phone)) return setError(`Please check ${a.firstName}'s phone number.`);
      if (!a.gender || !a.maritalStatus) return setError(`Please choose ${a.firstName}'s gender and marital status.`);
    }
    const kids = children.filter((c) => c.firstName.trim());
    for (const c of kids) {
      if (!c.dateOfBirth) return setError(`Please add ${c.firstName}'s date of birth.`);
      if (!c.gender || !c.maritalStatus) return setError(`Please choose ${c.firstName}'s gender and marital status.`);
      const age = (Date.now() - new Date(c.dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000);
      if (age >= 18) return setError(`${c.firstName} is 18 or over, so they can fill in this form with their own details.`);
    }
    if (kids.length && formData.get('guardianConfirmed') !== 'on') {
      return setError('Please confirm you are the parent or guardian of the children you have added.');
    }

    const payload: Record<string, unknown> = {
      firstName: formData.get('firstName'),
      lastName: formData.get('lastName'),
      email: formData.get('email'),
      phone: formData.get('phone') || undefined,
      addressLine1: formData.get('addressLine1') || undefined,
      postcode: formData.get('postcode') || undefined,
      townCity: formData.get('townCity') || undefined,
      country: formData.get('country') || undefined,
      referralCode: referralCode || undefined,
      children: kids.map(({ firstName, lastName, dateOfBirth, gender, maritalStatus }) => ({
        firstName: firstName.trim(),
        lastName: (lastName || surname).trim(),
        dateOfBirth,
        gender,
        maritalStatus,
      })),
      guardianConfirmed: kids.length ? true : undefined,
      householdSize: size,
      adults: grown.map(({ firstName, lastName, email, phone, relationship, gender, maritalStatus }) => ({
        gender,
        maritalStatus,
        firstName: firstName.trim(),
        lastName: (lastName || surname).trim(),
        email: email.trim(),
        phone,
        relationship,
      })),
    };

    payload.gender = formData.get('gender');
    payload.maritalStatus = formData.get('maritalStatus');
    if (isInChurch) {
      payload.visitContext = formData.get('visitContext');
    } else {
      payload.howHeard = formData.get('howHeard') || undefined;
      payload.isLocalToCarlisle = formData.get('isLocalToCarlisle') === 'true';
    }

    setIsSubmitting(true);
    try {
      const res = await apiFetch<RegistrationResult>('/people/public/im-new', { method: 'POST', body: JSON.stringify(payload) });
      setResult(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Something went wrong submitting your details. Please check them and try again, or speak to the protocol team on Sunday.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (result) return <ThankYou result={result} />;

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-3 rounded-2xl border border-brass/40 bg-brass/5 p-4 md:p-5">
            <legend className="px-1 font-display text-[22px] font-semibold uppercase tracking-[0.01em] text-midnight">Your household</legend>
            <p className="-mt-1 text-[17px] text-midnight">How many people live in your household, including you?</p>
            <HouseholdSizeChoice value={size} onChange={setSize} />
            {size !== null && (
              <p className="text-[15px] text-[#3E4456]">
                {size === 1
                  ? 'Just you. Lovely!'
                  : `You and ${others} other${others > 1 ? 's' : ''}. Add them below (${Math.min(entered, others)} of ${others} added). Your family welcome gift is ready once everyone is added.`}
              </p>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-4">
            <legend className="mb-1 font-display text-[22px] font-semibold uppercase tracking-[0.01em] text-midnight">About you</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input name="firstName" label="First name" required autoComplete="given-name" />
              <Input name="lastName" label="Surname" required autoComplete="family-name" value={surname} onChange={(e) => setSurname(e.target.value)} />
            </div>
            <Input name="email" type="email" label="Email" required autoComplete="email" />
            <Input name="phone" type="tel" label="Phone" required autoComplete="tel" hint={PHONE_HINT} />
          </fieldset>

          <fieldset className="flex flex-col gap-4">
            <legend className="mb-1 font-display text-[22px] font-semibold uppercase tracking-[0.01em] text-midnight">Your address</legend>
            <PostcodeLookup required />
            <p className="flex gap-2 text-[15px] leading-snug text-[#3E4456]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-forest" aria-hidden />
              We use this to keep your household together, so family members who register separately are linked automatically.
            </p>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select name="gender" label="Gender" required options={GENDERS} defaultValue="" />
            <Select name="maritalStatus" label="Marital status" required options={MARITAL} defaultValue="" />
          </div>

          {isInChurch ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                name="visitContext"
                label="This is..."
                required
                options={[
                  { value: 'FIRST_TIME', label: 'My first time here' },
                  { value: 'VISITED_BEFORE', label: "I've visited before" },
                  { value: 'WANT_TO_JOIN', label: 'I want to join' },
                ]}
              />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input name="howHeard" label="How did you hear about us? (optional)" />
              <Select
                name="isLocalToCarlisle"
                label={`Are you local to ${church.town}?`}
                options={[
                  { value: 'true', label: 'Yes' },
                  { value: 'false', label: 'No' },
                ]}
              />
            </div>
          )}

          {others > 0 && (
            <fieldset className="flex flex-col gap-4 rounded-2xl border border-ivory-line bg-ivory/60 p-4 md:p-5">
              <legend className="px-1 font-display text-[22px] font-semibold uppercase tracking-[0.01em] text-midnight">Adults who live with you</legend>
              <p className="-mt-1 text-[16px] text-[#3E4456]">Your partner, and anyone else 18 or over. We&apos;ll email them to let them know.</p>
              {adults.map((a, i) => (
                <div key={a.key} className="rounded-xl border border-ivory-line bg-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-display text-[17px] font-semibold uppercase tracking-[0.04em] text-forest">{a.relationship === 'PARTNER' ? 'Partner' : `Adult ${i + 1}`}</span>
                    <button type="button" onClick={() => removeAdult(a.key)} className="flex items-center gap-1.5 text-[15px] font-medium text-red-700 hover:underline">
                      <Trash2 className="h-4 w-4" aria-hidden /> Remove
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input label="First name" value={a.firstName} onChange={(e) => updateAdult(a.key, 'firstName', e.target.value)} required />
                    <Input label="Surname" value={a.lastName} onChange={(e) => updateAdult(a.key, 'lastName', e.target.value)} required />
                    <Input label="Email" type="email" value={a.email} onChange={(e) => updateAdult(a.key, 'email', e.target.value)} required />
                    <Input label="Phone" type="tel" value={a.phone} onChange={(e) => updateAdult(a.key, 'phone', e.target.value)} required />
                    <Select label="Gender" options={GENDERS} value={a.gender} onChange={(e) => updateAdult(a.key, 'gender', e.target.value)} required />
                    <Select label="Marital status" options={MARITAL} value={a.maritalStatus} onChange={(e) => updateAdult(a.key, 'maritalStatus', e.target.value)} required />
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                {!adults.some((a) => a.relationship === 'PARTNER') && (
                  <button type="button" onClick={() => addAdult('PARTNER')} className="flex items-center gap-2 rounded-[10px] border border-forest/40 bg-white px-5 py-3 text-[16px] font-semibold text-forest hover:border-forest">
                    <Plus className="h-4 w-4" aria-hidden /> Add my partner
                  </button>
                )}
                <button type="button" onClick={() => addAdult('OTHER')} className="flex items-center gap-2 rounded-[10px] border border-forest/40 bg-white px-5 py-3 text-[16px] font-semibold text-forest hover:border-forest">
                  <Plus className="h-4 w-4" aria-hidden /> Add another adult
                </button>
              </div>
            </fieldset>
          )}

          {others > 0 && (
          <fieldset className="flex flex-col gap-4 rounded-2xl border border-ivory-line bg-ivory/60 p-4 md:p-5">
            <legend className="px-1 font-display text-[22px] font-semibold uppercase tracking-[0.01em] text-midnight">Your children</legend>
            <p className="-mt-1 text-[16px] text-[#3E4456]">Coming with children under 18? Add them here and we&apos;ll get them ready for Sunday School.</p>

            {children.map((c, i) => (
              <div key={c.key} className="rounded-xl border border-ivory-line bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-[17px] font-semibold uppercase tracking-[0.04em] text-forest">Child {i + 1}</span>
                  <button type="button" onClick={() => removeChild(c.key)} className="flex items-center gap-1.5 text-[15px] font-medium text-red-700 hover:underline">
                    <Trash2 className="h-4 w-4" aria-hidden /> Remove
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input label="First name" value={c.firstName} onChange={(e) => updateChild(c.key, 'firstName', e.target.value)} required />
                  <Input label="Surname" value={c.lastName} onChange={(e) => updateChild(c.key, 'lastName', e.target.value)} required />
                  <Input label="Date of birth" type="date" max={today()} value={c.dateOfBirth} onChange={(e) => updateChild(c.key, 'dateOfBirth', e.target.value)} required />
                  <Select label="Gender" options={GENDERS} value={c.gender} onChange={(e) => updateChild(c.key, 'gender', e.target.value)} required />
                  <Select label="Marital status" options={MARITAL} value={c.maritalStatus} onChange={(e) => updateChild(c.key, 'maritalStatus', e.target.value)} required />
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addChild}
              className="flex items-center justify-center gap-2 self-start rounded-[10px] border border-forest/40 bg-white px-5 py-3 text-[16px] font-semibold text-forest hover:border-forest"
            >
              <Plus className="h-4 w-4" aria-hidden /> {children.length ? 'Add another child' : 'Add a child'}
            </button>

            {children.length > 0 && (
              <label className="flex items-start gap-3 text-[16px] text-midnight">
                <input type="checkbox" name="guardianConfirmed" className="mt-1 h-5 w-5 accent-forest" />
                I am 18 or over and the parent or legal guardian of the children I have added.
              </label>
            )}
          </fieldset>
          )}

          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-[16px] text-red-800">
              {error}
            </p>
          )}

          <p className="text-[14px] leading-snug text-[#3E4456]">
            By registering you agree to us keeping your details to welcome and care for you. See our{' '}
            <Link href="/privacy-policy" className="underline">privacy policy</Link>.
          </p>

          <Button type="submit" intent="primary" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting…' : 'Register my family'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

function ThankYou({ result }: { result: RegistrationResult }) {
  if (result.status === 'ALREADY_REGISTERED') {
    return (
      <Card>
        <CardBody className="flex flex-col items-center gap-4 py-10 text-center">
          <CheckCircle2 className="h-10 w-10 text-forest" aria-hidden />
          <p className="font-display text-[30px] font-semibold uppercase leading-tight text-midnight">Welcome back, {result.firstName}</p>
          <p className="max-w-md text-[18px] text-[#3E4456]">
            We already have your details. To add children or collect your family gift, please speak to the protocol team on Sunday and they&apos;ll help you.
          </p>
        </CardBody>
      </Card>
    );
  }

  const added = [...(result.adultsAdded ?? []), ...(result.childrenAdded ?? [])];
  const invited = result.adultsInvited ?? [];
  const existing = result.childrenAlreadyRegistered ?? [];

  return (
    <Card>
      <CardBody className="flex flex-col items-center gap-5 py-10 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brass/15 text-brass-dark">
          <Gift className="h-8 w-8" aria-hidden />
        </span>
        <div>
          <p className="font-display text-[34px] font-semibold uppercase leading-tight text-midnight">Thank you, {result.firstName}!</p>
          <p className="mt-2 text-[18px] text-[#3E4456]">Your family is registered. We can&apos;t wait to welcome you.</p>
        </div>

        {result.giftCode && !result.giftAlreadyCollected && (
          <div className="w-full max-w-sm rounded-2xl border-2 border-dashed border-brass bg-ivory px-6 py-6">
            <p className="text-[14px] font-semibold tracking-[0.2em] text-forest">YOUR FAMILY GIFT CODE</p>
            <p className="mt-2 font-display text-[40px] font-bold tracking-[0.06em] text-midnight">{result.giftCode}</p>
            <p className="mt-2 text-[16px] text-[#3E4456]">Show this code to the Church protocol team on Sunday to collect your welcome gift. We&apos;ve emailed it to you too.</p>
          </div>
        )}
        {!result.giftCode && (result.householdRemaining ?? 0) > 0 && (
          <div className="w-full max-w-sm rounded-2xl border border-brass/50 bg-ivory px-6 py-5">
            <p className="text-[16px] text-midnight">
              <strong>{result.householdRemaining} more</strong> {result.householdRemaining === 1 ? 'person' : 'people'} in your household still to add. Your family welcome gift code is ready once
              everyone is in.
            </p>
            <Link href="/create-account" className="mt-3 inline-block border-b border-brass pb-0.5 text-[16px] font-semibold text-midnight">
              Create your account to add them
            </Link>
          </div>
        )}
        {result.giftCode && result.giftAlreadyCollected && (
          <p className="max-w-sm text-[16px] text-[#3E4456]">Your household&apos;s welcome gift has already been collected.</p>
        )}

        {invited.length > 0 && (
          <p className="max-w-sm text-[16px] text-midnight">
            {invited.join(', ')} already {invited.length > 1 ? 'have accounts' : 'has an account'}, so we&apos;ve emailed them to agree to join your household.
          </p>
        )}
        {(added.length > 0 || existing.length > 0) && (
          <div className="w-full max-w-sm text-left text-[16px]">
            {added.length > 0 && (
              <p className="flex gap-2 text-midnight">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-forest" aria-hidden />
                Added: {added.join(', ')}
              </p>
            )}
            {existing.length > 0 && (
              <p className="mt-2 flex gap-2 text-midnight">
                <Info className="mt-0.5 h-5 w-5 shrink-0 text-brass-dark" aria-hidden />
                Already registered with us: {existing.join(', ')}
              </p>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
