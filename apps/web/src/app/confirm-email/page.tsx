'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { Spinner } from '@/components/ui';
import { apiFetch } from '@/services/api-client';

function Confirm() {
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<'working' | 'done' | 'failed'>('working');
  const [email, setEmail] = useState('');

  useEffect(() => {
    apiFetch<{ email: string }>('/auth/email/confirm', { method: 'POST', body: JSON.stringify({ token }) })
      .then((r) => {
        setEmail(r.email);
        setState('done');
      })
      .catch(() => setState('failed'));
  }, [token]);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] font-semibold uppercase leading-tight text-midnight">
        {state === 'failed' ? 'Link not valid' : 'Confirm your email'}
      </h1>
      {state === 'working' && <Spinner label="Confirming" />}
      {state === 'done' && (
        <>
          <p className="text-[17px] text-[#3E4456]">
            Your email is now <strong className="text-midnight">{email}</strong>. Please sign in again with it.
          </p>
          <Link href="/login?signin=1" className="btn-glow self-start bg-midnight px-6 py-3 text-[16px] text-ivory">
            Sign in
          </Link>
        </>
      )}
      {state === 'failed' && (
        <p className="text-[17px] text-[#3E4456]">
          This link has expired, was already used, or that address is taken. Request a new link from My Profile.
        </p>
      )}
    </div>
  );
}

export default function ConfirmEmailPage() {
  return (
    <AuthShell>
      <Suspense fallback={<Spinner label="Loading" />}>
        <Confirm />
      </Suspense>
    </AuthShell>
  );
}
