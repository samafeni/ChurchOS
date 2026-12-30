'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Sparkles, UserRound } from 'lucide-react';
import { Button, Input, Card, CardBody } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { AuthShell } from '@/components/auth/AuthShell';
import { ApiError } from '@/services/api-client';

const STAFF_ROLES = ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'];

type Path = 'choose' | 'new' | 'attending';

// Say what actually went wrong, so a member (or whoever is helping them)
// knows whether to retype, wait, or report a fault.
function loginErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'Incorrect email or password.';
    if (err.status === 429) return 'Too many attempts. Please wait a minute and try again.';
    if (err.status >= 500) return `Our server had a problem signing you in (error ${err.status}). Please try again shortly.`;
    return `Sign-in failed (error ${err.status}). Please try again.`;
  }
  return 'We could not reach the server. Check your connection and try again.';
}

function SignIn() {
  const { login, verifyTwoFactor, person, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const explicitNext = searchParams.get('next');
  // Someone sent here from a members' page has clearly been before.
  const [path, setPath] = useState<Path>(explicitNext || searchParams.get('signin') ? 'attending' : 'choose');

  const [pendingLoginToken, setPendingLoginToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Admins land on the admin dashboard; everyone else on their portal.
  function goOn(roles: string[]) {
    if (explicitNext) return router.push(explicitNext);
    router.push(roles.some((r) => STAFF_ROLES.includes(r)) ? '/admin' : '/portal');
  }

  // Already signed in (e.g. came back from the website): go straight in.
  useEffect(() => {
    if (isLoading || !person) return;
    if (person.staffSetupRequired) router.replace('/portal/settings?secure=1');
    else router.replace(explicitNext || (person.roles.some((r) => STAFF_ROLES.includes(r)) ? '/admin' : '/portal'));
  }, [isLoading, person, explicitNext, router]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    try {
      const result = await login(formData.get('email') as string, formData.get('password') as string);
      if (result.requires2FA && result.loginToken) setPendingLoginToken(result.loginToken);
      else if (result.staffSetupRequired) router.push('/portal/settings?secure=1');
      else goOn(result.roles ?? []);
    } catch (err) {
      setError(loginErrorMessage(err));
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
      const roles = await verifyTwoFactor(pendingLoginToken!, formData.get('code') as string);
      goOn(roles ?? []);
    } catch {
      setError('Incorrect code. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (path === 'choose') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-center font-display text-[34px] font-semibold uppercase leading-tight text-midnight">Welcome</h1>
        <p className="-mt-2 text-center text-[18px] text-[#3E4456]">Which best describes you?</p>
        <ChoiceCard
          icon={<Sparkles className="h-6 w-6" />}
          title="I'm new here"
          body="First time with us, or thinking of visiting."
          onClick={() => setPath('new')}
        />
        <ChoiceCard
          icon={<UserRound className="h-6 w-6" />}
          title="I've been attending"
          body="Sign in to your member account, or set one up."
          onClick={() => setPath('attending')}
        />
      </div>
    );
  }

  if (path === 'new') {
    return (
      <div className="flex flex-col gap-4">
        <BackLink onClick={() => setPath('choose')} />
        <h1 className="font-display text-[32px] font-semibold uppercase leading-tight text-midnight">You&apos;re very welcome</h1>
        <p className="text-[18px] text-[#3E4456]">Start by telling us about you and your family. It takes two minutes, and there&apos;s a welcome gift waiting on Sunday.</p>
        <Link href="/im-new" className="btn-glow mt-2 bg-brass px-6 py-4 text-[17px] text-midnight hover:bg-brass-light">
          Register my family <ArrowRight className="h-4 w-4" />
        </Link>
        <p className="text-center text-[16px] text-[#3E4456]">
          Just want an account?{' '}
          <Link href="/create-account" className="font-semibold text-midnight underline">Create an account</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!explicitNext && <BackLink onClick={() => setPath('choose')} />}
      <h1 className="font-display text-[32px] font-semibold uppercase leading-tight text-midnight">Welcome back</h1>
      {searchParams.get('reason') === 'idle' && (
        <p className="rounded-xl border border-navy/20 bg-navy-50 px-4 py-3 text-[15px] text-ink" role="status">You were signed out because the app was left open with no activity. Please sign in again.</p>
      )}
      <Card>
        <CardBody>
          {pendingLoginToken ? (
            <form onSubmit={handleTwoFactor} className="flex flex-col gap-4">
              <p className="text-[16px] text-[#3E4456]">Enter the 6-digit code from your authenticator app.</p>
              <Input name="code" label="Verification code" required maxLength={6} inputMode="numeric" autoComplete="one-time-code" />
              {error && <p className="text-[16px] text-red-700">{error}</p>}
              <Button type="submit" intent="primary" size="lg" disabled={isSubmitting}>
                {isSubmitting ? 'Verifying…' : 'Verify'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <Input name="email" type="email" label="Email" required autoComplete="email" />
              <Input name="password" type="password" label="Password" required autoComplete="current-password" />
              {error && <p className="text-[16px] text-red-700">{error}</p>}
              <Button type="submit" intent="primary" size="lg" disabled={isSubmitting}>
                {isSubmitting ? 'Signing in…' : 'Sign in'}
              </Button>
              <Link href="/forgot-password" className="text-center text-[16px] text-[#3E4456] hover:text-midnight">
                Forgot password?
              </Link>
            </form>
          )}
        </CardBody>
      </Card>
      <p className="text-center text-[16px] text-[#3E4456]">
        Attending but never signed in?{' '}
        <Link href="/create-account" className="font-semibold text-midnight underline">Set up your account</Link>
      </p>
      <p className="rounded-xl bg-white/70 px-4 py-3 text-center text-[15px] text-[#3E4456] ring-1 ring-ivory-line">
        Church staff and heads of department: sign in with your usual account. The admin dashboard appears once a pastor has given you access.
      </p>
    </div>
  );
}

function ChoiceCard({ icon, title, body, onClick }: { icon: React.ReactNode; title: string; body: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex items-center gap-4 rounded-2xl border border-ivory-line bg-white p-5 text-left transition hover:-translate-y-0.5 hover:border-brass hover:shadow-[0_20px_40px_-30px_rgba(14,30,69,.5)]"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brass/15 text-brass-dark">{icon}</span>
      <span className="flex-1">
        <span className="block font-display text-[24px] font-semibold uppercase leading-tight text-midnight">{title}</span>
        <span className="mt-0.5 block text-[16px] text-[#3E4456]">{body}</span>
      </span>
      <ArrowRight className="h-5 w-5 text-forest transition group-hover:translate-x-0.5" />
    </button>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="self-start text-[16px] font-medium text-[#3E4456] hover:text-midnight">
      ← Back
    </button>
  );
}

export default function LoginPage() {
  return <AuthShell><Suspense fallback={null}><SignIn /></Suspense></AuthShell>;
}
