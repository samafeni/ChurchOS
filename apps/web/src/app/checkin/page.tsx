'use client';

import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { Spinner } from '@/components/ui';
import { AuthShell } from '@/components/auth/AuthShell';
import { useAuth } from '@/lib/auth-context';
import { authedFetch, ApiError } from '@/services/api-client';

interface Result { service: string; startsAt: string; arrivedAt: string; callAt: string | null; onTime: boolean; worker: boolean; already: boolean }
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });

// A worker scanned the QR poster at the door: sign in if needed, then record their arrival.
function CheckIn() {
  const { person, profile, accessToken, isLoading } = useAuth();
  const router = useRouter();
  const k = useSearchParams().get('k') ?? '';
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sent = useRef(false);

  useEffect(() => {
    if (isLoading) return;
    if (!person || !accessToken) {
      router.replace(`/login?next=${encodeURIComponent(`/checkin?k=${k}`)}&signin=1`);
      return;
    }
    if (sent.current) return;
    sent.current = true;
    authedFetch<Result>('/qa/checkin', accessToken, { method: 'POST', body: JSON.stringify({ k }) })
      .then(setResult)
      .catch((err) => setError(err instanceof ApiError && err.detail ? err.detail : 'Could not check you in. Please try again.'));
  }, [isLoading, person, accessToken, k, router]);

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <AlertTriangle className="h-12 w-12 text-gold-700" aria-hidden />
        <p className="text-lg text-ink">{error}</p>
        <Link href="/portal" className="text-navy underline">Go to my portal</Link>
      </div>
    );
  }
  if (!result) return <div className="flex justify-center"><Spinner /></div>;
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      {result.onTime ? <CheckCircle2 className="h-14 w-14 text-green-700" aria-hidden /> : <Clock className="h-14 w-14 text-gold-700" aria-hidden />}
      <h1 className="font-display text-2xl font-semibold text-ink">{result.already ? 'Already checked in' : `Welcome, ${profile?.firstName ?? ''}`}</h1>
      <p className="text-lg text-ink">
        {result.service} · arrived {hhmm(result.arrivedAt)}
      </p>
      {result.worker && result.callAt && (
        <p className={`text-[15px] ${result.onTime ? 'text-green-700' : 'text-gold-700'}`}>
          {result.onTime ? `On time (call time ${hhmm(result.callAt)}). Thank you!` : `After the call time of ${hhmm(result.callAt)}. Thank you for coming.`}
        </p>
      )}
      <Link href="/portal/qa" className="mt-2 text-navy underline">My service checks</Link>
    </div>
  );
}

export default function CheckinPage() {
  return (
    <AuthShell>
      <Suspense fallback={<Spinner />}>
        <CheckIn />
      </Suspense>
    </AuthShell>
  );
}
