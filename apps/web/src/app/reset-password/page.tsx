'use client';

import { FormEvent, Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button, Input, Card, CardBody } from '@/components/ui';
import { AuthShell } from '@/components/auth/AuthShell';
import { apiFetch } from '@/services/api-client';

// Used for both "reset my password" and, with ?setup=1, "choose your
// password" when someone has just created their account.
function ResetPasswordForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const isSetup = params.get('setup') === '1';
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const f = new FormData(event.currentTarget);
    const newPassword = f.get('newPassword') as string;
    if (newPassword !== f.get('confirmPassword')) return setError('The two passwords do not match.');
    setIsSubmitting(true);
    try {
      await apiFetch('/auth/password/reset', { method: 'POST', body: JSON.stringify({ token, newPassword }) });
      router.push('/login?signin=1');
    } catch {
      setError('That link is invalid or has expired. Please request a new one.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] font-semibold uppercase leading-tight text-midnight">
        {isSetup ? 'Choose your password' : 'Reset your password'}
      </h1>
      <Card>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input name="newPassword" type="password" label="New password (at least 8 characters)" required minLength={8} autoComplete="new-password" />
            <Input name="confirmPassword" type="password" label="Type it again" required minLength={8} autoComplete="new-password" />
            {error && <p className="text-[16px] text-red-700">{error}</p>}
            <Button type="submit" intent="primary" size="lg" disabled={isSubmitting || !token}>
              {isSubmitting ? 'Saving…' : isSetup ? 'Create my account' : 'Reset password'}
            </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
