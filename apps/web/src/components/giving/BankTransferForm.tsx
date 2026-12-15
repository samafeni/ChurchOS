'use client';

import { FormEvent, useState } from 'react';
import { BadgePercent, CheckCircle2, Copy } from 'lucide-react';
import { Button, Card, CardBody, Input, Select } from '@/components/ui';
import { PostcodeLookup } from '@/components/forms/PostcodeLookup';
import { useToast } from '@/components/ui/Toast';
import { apiFetch, ApiError } from '@/services/api-client';
import { churchProfile } from '@/lib/church-profile';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '@/lib/phone';
import { church } from '@churchos/church-config';

export const FUNDS = [
  { value: 'TITHE', label: 'Tithe' },
  { value: 'OFFERING', label: 'Offering' },
  { value: 'THANKSGIVING', label: 'Thanksgiving Offering' },
  { value: 'SEED_OF_FAITH', label: 'Seed of Faith' },
  { value: 'BUILDING_FUND', label: 'Building Fund' },
  { value: 'MISSION_GIVING', label: 'Missions' },
  { value: 'WELFARE', label: 'Welfare' },
  { value: 'SPECIAL_GIVING', label: 'Special Giving' },
  { value: 'GOOD_WOMEN', label: 'Good Women' },
  { value: 'GENERAL', label: 'General funds' },
];

const today = () => new Date().toISOString().slice(0, 10);

// The church's bank details, with copy buttons.
export function BankDetails() {
  const toast = useToast();
  const rows: [string, string][] = [
    ['Account name', churchProfile.bankDetails.accountName],
    ['Sort code', churchProfile.bankDetails.sortCode],
    ['Account number', churchProfile.bankDetails.accountNumber],
  ];
  return (
    <dl className="divide-y divide-white/15 rounded-2xl bg-white/10">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-3 px-5 py-3">
          <dt className="text-[15px] text-ivory/70">{k}</dt>
          <dd className="flex items-center gap-2 font-mono text-[18px] font-semibold tracking-wide text-ivory">
            {v}
            <button
              type="button"
              aria-label={`Copy ${k.toLowerCase()}`}
              onClick={() => navigator.clipboard?.writeText(v.replace(/-/g, '')).then(() => toast(`${k} copied.`))}
              className="rounded-md p-1 text-ivory/70 hover:bg-white/10 hover:text-ivory"
            >
              <Copy className="h-4 w-4" aria-hidden />
            </button>
          </dd>
        </div>
      ))}
    </dl>
  );
}

// "I've given by bank transfer": tells Finance about the gift so it can be
// matched to the bank statement, and lets UK taxpayers add Gift Aid.
export function BankTransferForm() {
  const [ukResident, setUkResident] = useState(false);
  const [giftAid, setGiftAid] = useState(false);
  const [future, setFuture] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    if (!isValidPhone(f.get('phone'))) return setError(PHONE_ERROR);
    const amount = Number(String(f.get('amount')).replace(/[£,\s]/g, ''));
    if (!(amount > 0)) return setError('Please enter the amount you gave.');
    setBusy(true);
    try {
      await apiFetch('/giving/bank-transfers', {
        method: 'POST',
        body: JSON.stringify({
          firstName: f.get('firstName'),
          lastName: f.get('lastName'),
          email: f.get('email'),
          phone: f.get('phone'),
          amount,
          giftDate: f.get('giftDate'),
          category: f.get('category'),
          bankReference: f.get('bankReference') || undefined,
          ukResident,
          giftAid,
          title: giftAid ? f.get('title') || undefined : undefined,
          houseNameNumber: giftAid ? f.get('houseNameNumber') : undefined,
          homeAddress: giftAid ? f.get('homeAddress') || undefined : undefined,
          postcode: giftAid ? f.get('postcode') : undefined,
          coversFutureGifts: giftAid ? f.get('coversFutureGifts') === 'on' : undefined,
        }),
      });
      setDone(String(f.get('firstName')));
    } catch (err) {
      setError(err instanceof ApiError && err.detail ? err.detail : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Card>
        <CardBody className="flex flex-col items-center gap-3 py-10 text-center">
          <CheckCircle2 className="h-10 w-10 text-forest" aria-hidden />
          <p className="font-display text-[26px] font-semibold uppercase text-midnight">Thank you, {done}</p>
          <p className="max-w-md text-[17px] text-[#3E4456]">
            We&apos;ve let the finance team know. They will match your gift to our bank statement{giftAid ? ' and include it in our Gift Aid claim' : ''}. God bless you.
          </p>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="firstName" label="First name" required autoComplete="given-name" />
            <Input name="lastName" label="Surname" required autoComplete="family-name" />
            <Input name="email" type="email" label="Email" required autoComplete="email" />
            <Input name="phone" type="tel" label="Phone" required autoComplete="tel" hint={PHONE_HINT} />
            <Input name="amount" label="Amount (£)" inputMode="decimal" required placeholder="e.g. 50" />
            <Input name="giftDate" type="date" label="Date you gave" required max={today()} defaultValue={today()} />
            <Select name="category" label="What is it for?" options={FUNDS} defaultValue="TITHE" />
            <Input name="bankReference" label="Reference you used (optional)" maxLength={40} />
          </div>

          <label className="flex items-start gap-3 text-[16px] text-ink">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-[#0B4D2C]"
              checked={ukResident}
              onChange={(e) => {
                setUkResident(e.target.checked);
                if (!e.target.checked) setGiftAid(false);
              }}
            />
            I am a UK resident
          </label>

          <label className={`flex items-start gap-3 text-[16px] ${ukResident ? 'text-ink' : 'text-ink-faint'}`}>
            <input type="checkbox" className="mt-1 h-4 w-4 accent-[#0B4D2C]" disabled={!ukResident} checked={giftAid} onChange={(e) => setGiftAid(e.target.checked)} />
            <span>
              <span className="flex items-center gap-1.5 font-semibold">
                <BadgePercent className="h-4 w-4 text-brass-dark" aria-hidden /> Claim Gift Aid on my gift
              </span>
              <span className="block text-[15px] text-ink-soft">If you pay UK tax, Gift Aid adds 25p to every £1 you give, at no cost to you.</span>
            </span>
          </label>

          {giftAid && (
            <div className="flex flex-col gap-4 rounded-xl border border-ivory-line bg-ivory/60 p-4">
              <p className="text-[15px] text-[#3E4456]">
                I want to Gift Aid my donation{future ? <strong> and any donations I make in the future or have made in the past 4 years</strong> : null} to {church.name}. I am a UK taxpayer and understand that if I pay
                less Income Tax and/or Capital Gains Tax than the amount of Gift Aid claimed on all my donations in that tax year it is my responsibility to pay any difference.
              </p>
              <label className="flex items-start gap-3 text-[15px] text-ink">
                <input type="checkbox" name="coversFutureGifts" checked={future} onChange={(e) => setFuture(e.target.checked)} className="mt-1 h-4 w-4 accent-[#0B4D2C]" />
                This declaration covers my future gifts too (untick for this gift only)
              </label>
              <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
                <Input name="title" label="Title (optional)" maxLength={4} placeholder="Mrs" />
                <Input name="houseNameNumber" label="House name or number" required maxLength={60} />
              </div>
              <PostcodeLookup line1Name="homeAddress" line1Label="Home address (first line)" required allowInternational={false} onFound={(a) => {
                const house = document.querySelector<HTMLInputElement>('input[name="houseNameNumber"]');
                const num = a.line1.match(/^(\d+[A-Z]?)\s/)?.[1];
                if (house && !house.value) house.value = num ?? a.line1;
              }} />
              <p className="text-[14px] text-ink-soft">Please tell us if you change your name or address, or stop paying enough tax.</p>
            </div>
          )}

          {error && <p className="text-[15px] text-red-700">{error}</p>}
          <Button type="submit" intent="primary" disabled={busy} className="self-start">
            {busy ? 'Sending…' : 'Tell us about my gift'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
