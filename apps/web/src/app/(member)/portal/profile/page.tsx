'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Container, Card, CardBody, Input, Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth, ApiError } from '@/lib/auth-context';
import { MyHousehold } from '@/components/portal/MyHousehold';
import { JoinedMonth } from '@/components/forms/JoinedMonth';
import { useToast } from '@/components/ui/Toast';
import { isValidPhone, PHONE_ERROR, PHONE_HINT } from '@/lib/phone';

interface FullProfile {
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth: string | null;
  phone: string | null;
  alternativePhone: string | null;
  address: string | null;
  occupation: string | null;
  joinedChurchAt: string | null;
  memberNumber: string | null;
  inChurchDirectory: boolean;
}

export default function ProfilePage() {
  const { portalFetch } = usePortalApi();
  const { refreshProfile } = useAuth();
  const [profile, setProfile] = useState<FullProfile | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);

  async function requestEmailChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEmailMsg(null);
    const newEmail = new FormData(event.currentTarget).get('newEmail') as string;
    try {
      await portalFetch('/auth/email/change', { method: 'POST', body: JSON.stringify({ newEmail }) });
      setEmailMsg(`We've sent a link to ${newEmail}. Click it to finish the change.`);
      setEmailOpen(false);
    } catch (err) {
      setEmailMsg(err instanceof ApiError && err.status === 400 ? 'That address is already in use, or is the same as your current one.' : 'Could not send the link. Please try again.');
    }
  }

  const reload = () => portalFetch<FullProfile>('/people/me').then(setProfile);
  useEffect(() => {
    portalFetch<FullProfile>('/people/me').then(setProfile);
  }, [portalFetch]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setError(null);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    if (!isValidPhone(formData.get('phone'))) {
      setIsSubmitting(false);
      return setError(PHONE_ERROR);
    }

    try {
      const updated = await portalFetch<FullProfile>('/people/me', {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: formData.get('firstName') || undefined,
          lastName: formData.get('lastName') || undefined,
          dateOfBirth: formData.get('dateOfBirth') || undefined,
          phone: formData.get('phone') || undefined,
          alternativePhone: formData.get('alternativePhone') || undefined,
          occupation: formData.get('occupation') || undefined,
          joinedChurchOn: formData.get('joinedChurchOn') || undefined,
          inChurchDirectory: formData.get('inChurchDirectory') === 'on',
        }),
      });
      setProfile(updated);
      await refreshProfile();
      setSaved(true);
      toast('Your profile has been saved.');
    } catch {
      setError('Could not save. Please check your details and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!profile) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading profile" />
      </Container>
    );
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">My Profile</h1>
        {profile.memberNumber && <p className="mt-1 text-sm text-ink-soft">Member No. {profile.memberNumber}</p>}

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input name="firstName" label="First name" defaultValue={profile.firstName} required maxLength={60} />
                <Input name="lastName" label="Last name" defaultValue={profile.lastName} required maxLength={60} />
              </div>
              <div className="sm:max-w-[240px]">
                <Input name="dateOfBirth" label="Date of birth" type="date" max={new Date().toISOString().slice(0, 10)} defaultValue={profile.dateOfBirth?.slice(0, 10) ?? ''} />
              </div>
              <div>
                <Input label="Email (you sign in with this)" defaultValue={profile.email} disabled />
                {!emailOpen && (
                  <button type="button" onClick={() => setEmailOpen(true)} className="mt-1.5 text-[14px] font-semibold text-navy hover:underline">
                    Change email
                  </button>
                )}
                {emailMsg && <p className="mt-1.5 text-[14px] text-ink-soft">{emailMsg}</p>}
              </div>
              <Input name="phone" type="tel" label="Phone" required autoComplete="tel" hint={PHONE_HINT} defaultValue={profile.phone ?? ''} />
              <Input name="alternativePhone" label="Alternative phone" defaultValue={profile.alternativePhone ?? ''} />
              <div className="flex flex-col gap-1">
                <span className="text-[15px] font-medium text-midnight">Home address</span>
                <p className="text-[16px] text-ink">{profile.address || 'Not added yet'}</p>
                <a href="#household" className="w-fit text-[14px] font-medium text-forest hover:underline">
                  {profile.address ? 'Change it in My household below' : 'Add it in My household below'}
                </a>
              </div>
              <Input name="occupation" label="Occupation" defaultValue={profile.occupation ?? ''} />
              <JoinedMonth label="Attending RCCG Carlisle Prayer Chapel since" defaultValue={profile.joinedChurchAt?.slice(0, 7) ?? null} />
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="inChurchDirectory" defaultChecked={profile.inChurchDirectory} className="h-4 w-4 rounded border-ink/30" />
                List my name and photo in the church directory
              </label>
              {saved && <p role="status" className="text-[15px] font-medium text-forest">Your profile has been saved.</p>}
              {error && <p className="text-sm text-red-700">{error}</p>}
              <Button type="submit" intent="primary" disabled={isSubmitting}>
                {isSubmitting ? 'Saving…' : 'Save Changes'}
              </Button>
            </form>
          </CardBody>
        </Card>

        {emailOpen && (
          <Card className="mt-6">
            <CardBody>
              <form onSubmit={requestEmailChange} className="flex flex-col gap-3">
                <p className="text-[15px] text-ink-soft">We&apos;ll send a link to the new address. Your email changes when you click it.</p>
                <Input name="newEmail" type="email" label="New email address" required autoComplete="email" />
                <div className="flex gap-3">
                  <Button type="submit" intent="primary">Send link</Button>
                  <Button type="button" intent="ghost" onClick={() => setEmailOpen(false)}>Cancel</Button>
                </div>
              </form>
            </CardBody>
          </Card>
        )}

        <div id="household" className="scroll-mt-24">
          <MyHousehold surname={profile.lastName} onSaved={reload} />
        </div>
      </div>
    </Container>
  );
}
