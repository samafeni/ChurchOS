'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Container, Card, CardBody, Input, Button, Select, Spinner } from '@/components/ui';
import { PostcodeLookup } from '@/components/forms/PostcodeLookup';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth, ApiError } from '@/lib/auth-context';
import { MyHousehold } from '@/components/portal/MyHousehold';
import { PhotoUpload } from '@/components/portal/PhotoUpload';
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
  gender?: string;
  maritalStatus?: string | null;
  photoUrl?: string | null;
  isMinor?: boolean;
}

// Profile photos are for adults (18+), in line with the children's-photo rule.
function isAdult(p: FullProfile): boolean {
  if (p.isMinor) return false;
  if (!p.dateOfBirth) return true;
  const dob = new Date(p.dateOfBirth);
  const now = new Date();
  const age = now.getFullYear() - dob.getFullYear() - (now < new Date(now.getFullYear(), dob.getMonth(), dob.getDate()) ? 1 : 0);
  return age >= 18;
}

interface Home {
  addressLine1: string | null;
  postcode: string | null;
  townCity: string | null;
  country: string | null;
  maritalStatus: string | null;
  weddingAnniversary: string | null;
}

const MARITAL = [
  { value: '', label: 'Choose…' },
  { value: 'SINGLE', label: 'Single' },
  { value: 'MARRIED', label: 'Married' },
  { value: 'WIDOWED', label: 'Widowed' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'SEPARATED', label: 'Separated' },
];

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
  const [home, setHome] = useState<Home | null>(null);
  const [marital, setMarital] = useState('');
  const [householdKey, setHouseholdKey] = useState(0);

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

  const loadHome = () =>
    portalFetch<Home>('/people/me/household').then((h) => {
      setHome(h);
      setMarital(h.maritalStatus ?? '');
    });
  const reload = () => Promise.all([portalFetch<FullProfile>('/people/me').then(setProfile), loadHome()]);
  useEffect(() => {
    portalFetch<FullProfile>('/people/me').then(setProfile);
    portalFetch<Home>('/people/me/household').then((h) => {
      setHome(h);
      setMarital(h.maritalStatus ?? '');
    });
  }, [portalFetch]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setError(null);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);
    if (!formData.get('dateOfBirth')) {
      setIsSubmitting(false);
      return setError('Please add your date of birth.');
    }
    if (!((formData.get('addressLine1') as string) || '').trim()) {
      setIsSubmitting(false);
      return setError('Please add your home address (search by postcode, or type the first line).');
    }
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
          gender: formData.get('gender') || undefined,
          maritalStatus: marital || undefined,
          phone: formData.get('phone') || undefined,
          alternativePhone: formData.get('alternativePhone') || undefined,
          occupation: formData.get('occupation') || undefined,
          joinedChurchOn: formData.get('joinedChurchOn') || undefined,
          inChurchDirectory: formData.get('inChurchDirectory') === 'on',
        }),
      });
      // The home address is the household's address, so it saves there too.
      const line1 = ((formData.get('addressLine1') as string) || '').trim();
      if (line1) {
        const anniversary = (formData.get('weddingAnniversary') as string) || '';
        await portalFetch('/people/me/household', {
          method: 'PUT',
          body: JSON.stringify({
            addressLine1: line1,
            postcode: (formData.get('postcode') as string) || undefined,
            townCity: (formData.get('townCity') as string) || undefined,
            country: (formData.get('country') as string) || undefined,
            maritalStatus: marital || undefined,
            weddingAnniversary: marital === 'MARRIED' && anniversary ? anniversary : undefined,
          }),
        });
        await loadHome();
        setHouseholdKey((k) => k + 1);
      }
      setProfile(updated);
      await refreshProfile();
      setSaved(true);
      toast('Your profile has been saved.');
    } catch (err) {
      setError(err instanceof ApiError && err.detail ? err.detail : 'Could not save. Please check your details and try again.');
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
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-2xl font-semibold text-ink">My Profile</h1>
        {profile.memberNumber && <p className="mt-1 text-sm text-ink-soft">Member No. {profile.memberNumber}</p>}

        <Card className="mt-6">
          <CardBody>
            <PhotoUpload
              firstName={profile.firstName}
              lastName={profile.lastName}
              photoUrl={profile.photoUrl ?? null}
              allowed={isAdult(profile)}
              send={portalFetch}
              onChange={(photoUrl) => {
                setProfile((p) => (p ? { ...p, photoUrl } : p));
                refreshProfile();
                toast(photoUrl ? 'Your photo has been saved.' : 'Your photo has been removed.');
              }}
            />
          </CardBody>
        </Card>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input name="firstName" label="First name" defaultValue={profile.firstName} required maxLength={60} />
                <Input name="lastName" label="Last name" defaultValue={profile.lastName} required maxLength={60} />
              </div>
              <div className="sm:max-w-[240px]">
                <Input name="dateOfBirth" label="Date of birth" type="date" required max={new Date().toISOString().slice(0, 10)} defaultValue={profile.dateOfBirth?.slice(0, 10) ?? ''} />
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
              <div id="home-address" className="scroll-mt-24" />
              {home ? (
                <PostcodeLookup defaultLine1={home.addressLine1 ?? ''} defaultPostcode={home.postcode ?? ''} defaultCountry={home.country} defaultTown={home.townCity} />
              ) : (
                <Spinner label="Loading address" />
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Select
                  name="gender"
                  label="Male or female"
                  required
                  defaultValue={profile.gender && profile.gender !== 'NOT_SPECIFIED' ? profile.gender : ''}
                  options={[{ value: '', label: 'Choose…' }, { value: 'MALE', label: 'Male' }, { value: 'FEMALE', label: 'Female' }]}
                />
                <Select label="Marital status" options={MARITAL} value={marital} onChange={(e) => setMarital(e.target.value)} required />
                {marital === 'MARRIED' && (
                  <Input name="weddingAnniversary" label="Wedding anniversary" type="date" max={new Date().toISOString().slice(0, 10)} defaultValue={home?.weddingAnniversary?.slice(0, 10) ?? ''} />
                )}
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
          <MyHousehold key={householdKey} surname={profile.lastName} onSaved={reload} />
        </div>
      </div>
    </Container>
  );
}
