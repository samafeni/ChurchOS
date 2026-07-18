'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { Button, Input, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { MailCheck } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    const email = new FormData(event.currentTarget).get('email') as string;
    try {
      await apiFetch('/auth/password/forgot', { method: 'POST', body: JSON.stringify({ email }) });
    } finally {
      // Always shows the same confirmation, whether or not the email
      // matched an account — the API itself never reveals that either.
      setSubmitted(true);
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-50 px-4">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-6 block text-center font-display text-xl font-semibold text-navy">
          RCCG Carlisle
        </Link>
        <Card>
          <CardBody>
            {submitted ? (
              <EmptyState
                icon={<MailCheck className="h-8 w-8 text-green-700" />}
                title="Check your email"
                description="If that address matches an account, a reset link is on its way."
              />
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <p className="text-sm text-ink-soft">We&apos;ll email you a link to reset your password.</p>
                <Input name="email" type="email" label="Email" required />
                <Button type="submit" intent="primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Sending…' : 'Send Reset Link'}
                </Button>
              </form>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
