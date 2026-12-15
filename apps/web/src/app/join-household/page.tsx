'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button, Spinner } from '@/components/ui';
import { apiFetch, ApiError } from '@/services/api-client';
import { church } from '@churchos/church-config';

// The partner opens this from their invitation email. Joining needs a click
// (not just opening the link), so email link-checkers can't accept it.
function Join() {
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<'ask' | 'working' | 'done' | 'failed'>('ask');
  const [who, setWho] = useState('');
  const [reason, setReason] = useState('');

  async function join() {
    setState('working');
    try {
      const r = await apiFetch<{ partnerFirstName: string }>('/people/household/join', { method: 'POST', body: JSON.stringify({ token }) });
      setWho(r.partnerFirstName);
      setState('done');
    } catch (err) {
      setReason(err instanceof ApiError && err.detail ? err.detail : 'Something went wrong. Please try again.');
      setState('failed');
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[32px] font-semibold uppercase leading-tight text-midnight">
        {state === 'done' ? 'You’re linked' : state === 'failed' ? 'Link not valid' : 'Join your partner’s household'}
      </h1>
      {state === 'ask' && (
        <>
          <p className="text-[17px] text-[#3E4456]">Your partner asked to put you both in one household at {church.name}. Would you like to join?</p>
          <div className="flex gap-3">
            <Button intent="primary" onClick={join} disabled={!token}>
              Yes, join
            </Button>
            <Link href="/" className="self-center text-[16px] font-medium text-ink-soft hover:text-midnight">
              No thanks
            </Link>
          </div>
        </>
      )}
      {state === 'working' && <Spinner label="Joining" />}
      {state === 'done' && (
        <>
          <p className="text-[17px] text-[#3E4456]">You and {who} are now in the same household. You can see it under My Profile.</p>
          <Link href="/portal/profile" className="btn-glow self-start bg-midnight px-6 py-3 text-[16px] text-ivory">
            Go to My Profile
          </Link>
        </>
      )}
      {state === 'failed' && <p className="text-[17px] text-[#3E4456]">{reason}</p>}
    </div>
  );
}

export default function JoinHouseholdPage() {
  return (
    <AuthShell>
      <Suspense fallback={<Spinner label="Loading" />}>
        <Join />
      </Suspense>
    </AuthShell>
  );
}
