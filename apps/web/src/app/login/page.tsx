'use client';

import { FormEvent, Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button, Input, Card, CardBody } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { ApiError } from '@/services/api-client';

function LoginForm() {
  const { login, verifyTwoFactor } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') ?? '/portal';

  const [pendingLoginToken, setPendingLoginToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      const result = await login(formData.get('email') as string, formData.get('password') as string);
      if (result.requires2FA && result.loginToken) {
        setPendingLoginToken(result.loginToken);
      } else {
        router.push(nextPath);
      }
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? 'Incorrect email or password.' : 'Something went wrong — please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleTwoFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      await verifyTwoFactor(pendingLoginToken!, formData.get('code') as string);
      router.push(nextPath);
    } catch {
      setError('Incorrect code — please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardBody>
        {pendingLoginToken ? (
          <form onSubmit={handleTwoFactor} className="flex flex-col gap-4">
            <p className="text-sm text-ink-soft">Enter the 6-digit code from your authenticator app.</p>
            <Input name="code" label="Verification code" required maxLength={6} autoComplete="one-time-code" />
            {error && <p className="text-sm text-red-700">{error}</p>}
            <Button type="submit" intent="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Verifying…' : 'Verify'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <Input name="email" type="email" label="Email" required />
            <Input name="password" type="password" label="Password" required />
            {error && <p className="text-sm text-red-700">{error}</p>}
            <Button type="submit" intent="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Sign In'}
            </Button>
            <Link href="/forgot-password" className="text-center text-sm text-ink-soft hover:text-navy">
              Forgot password?
            </Link>
          </form>
        )}
      </CardBody>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-50 px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 block text-center font-display text-xl font-semibold text-navy">
          RCCG Carlisle
        </Link>
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
