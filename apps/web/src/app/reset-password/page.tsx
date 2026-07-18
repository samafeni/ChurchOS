'use client';

import { FormEvent, Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button, Input, Card, CardBody } from '@/components/ui';
import { apiFetch } from '@/services/api-client';

function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const newPassword = new FormData(event.currentTarget).get('newPassword') as string;
    try {
      await apiFetch('/auth/password/reset', { method: 'POST', body: JSON.stringify({ token, newPassword }) });
      router.push('/login');
    } catch {
      setError('That reset link is invalid or has expired — request a new one.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input name="newPassword" type="password" label="New password" required minLength={8} />
          {error && <p className="text-sm text-red-700">{error}</p>}
          <Button type="submit" intent="primary" disabled={isSubmitting || !token}>
            {isSubmitting ? 'Resetting…' : 'Reset Password'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-50 px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 block text-center font-display text-xl font-semibold text-navy">
          RCCG Carlisle
        </Link>
        <Suspense fallback={null}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
