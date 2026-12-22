'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { Button, Input, Select, Card, CardBody } from '@/components/ui';
import { AuthShell } from '@/components/auth/AuthShell';
import { apiFetch } from '@/services/api-client';
import { JoinedMonth } from '@/components/forms/JoinedMonth';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '@/lib/phone';

// Create an account: name + email only. We email a link to choose a
// password, which proves the address is theirs. The reply is the same
// whether or not the email is already known, so it can't be used to find
// out who attends.
export default function CreateAccountPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attends, setAttends] = useState<'new' | 'existing' | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const f = new FormData(event.currentTarget);
    if (!isValidPhone(f.get('phone'))) {
      setIsSubmitting(false);
      return setError(PHONE_ERROR);
    }
    const email = String(f.get('email'));
    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ firstName: f.get('firstName'), lastName: f.get('lastName'), email, phone: f.get('phone'), gender: f.get('gender'), maritalStatus: f.get('maritalStatus'), joinedChurchOn: f.get('joinedChurchOn') || undefined }),
      });
      setSentTo(email);
    } catch {
      setError('Something went wrong. Please try again in a minute.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell>
      {sentTo ? (
        <Card>
          <CardBody className="flex flex-col items-center gap-4 py-10 text-center">
            <MailCheck className="h-10 w-10 text-forest" aria-hidden />
            <h1 className="font-display text-[30px] font-semibold uppercase leading-tight text-midnight">Check your email</h1>
            <p className="text-[18px] text-[#3E4456]">
              We&apos;ve sent a link to <strong className="text-midnight">{sentTo}</strong>. Open it to choose your password. It expires in 30 minutes.
            </p>
            <p className="text-[15px] text-[#3E4456]">Nothing arrived? Check your junk folder, or try again in a minute.</p>
          </CardBody>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-[32px] font-semibold uppercase leading-tight text-midnight">Create your account</h1>
          <p className="text-[18px] text-[#3E4456]">If you&apos;ve already registered your family with us, use the same email and we&apos;ll connect your account to it.</p>
          <Card>
            <CardBody>
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input name="firstName" label="First name" required autoComplete="given-name" />
                  <Input name="lastName" label="Surname" required autoComplete="family-name" />
                </div>
                <Input name="email" type="email" label="Email" required autoComplete="email" />
                <Input name="phone" type="tel" label="Phone" required autoComplete="tel" hint={PHONE_HINT} />
                <Select name="gender" label="Gender" required defaultValue="" options={[{ value: '', label: 'Choose…' }, { value: 'MALE', label: 'Male' }, { value: 'FEMALE', label: 'Female' }]} />
                <Select
                  name="maritalStatus"
                  label="Marital status"
                  required
                  defaultValue=""
                  options={[
                    { value: '', label: 'Choose…' },
                    { value: 'SINGLE', label: 'Single' },
                    { value: 'MARRIED', label: 'Married' },
                    { value: 'WIDOWED', label: 'Widowed' },
                    { value: 'DIVORCED', label: 'Divorced' },
                    { value: 'SEPARATED', label: 'Separated' },
                  ]}
                />
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1.5 text-[15px] font-medium text-midnight">Are you new to the church?</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ['new', "Yes, I'm new"],
                      ['existing', 'No, I already attend'],
                    ] as const).map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setAttends(v)}
                        aria-pressed={attends === v}
                        className={`rounded-xl border px-3 py-3 text-[16px] font-medium ${attends === v ? 'border-midnight bg-midnight text-ivory' : 'border-ivory-line bg-white text-ink hover:border-brass'}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </fieldset>
                {attends === 'existing' && <JoinedMonth />}
                {error && <p className="text-[16px] text-red-700">{error}</p>}
                <Button type="submit" intent="primary" size="lg" disabled={isSubmitting}>
                  {isSubmitting ? 'Sending…' : 'Email me a link'}
                </Button>
              </form>
            </CardBody>
          </Card>
          <p className="text-center text-[16px] text-[#3E4456]">
            Already have an account?{' '}
            <Link href="/login?signin=1" className="font-semibold text-midnight underline">Sign in</Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
