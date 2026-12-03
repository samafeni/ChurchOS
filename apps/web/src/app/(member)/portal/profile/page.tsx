'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Container, Card, CardBody, Input, Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';
import { MyHousehold } from '@/components/portal/MyHousehold';

interface FullProfile {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  alternativePhone: string | null;
  address: string | null;
  occupation: string | null;
  memberNumber: string | null;
  inChurchDirectory: boolean;
}

export default function ProfilePage() {
  const { portalFetch } = usePortalApi();
  const { refreshProfile } = useAuth();
  const [profile, setProfile] = useState<FullProfile | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    portalFetch<FullProfile>('/people/me').then(setProfile);
  }, [portalFetch]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const updated = await portalFetch<FullProfile>('/people/me', {
        method: 'PATCH',
        body: JSON.stringify({
          phone: formData.get('phone') || undefined,
          alternativePhone: formData.get('alternativePhone') || undefined,
          address: formData.get('address') || undefined,
          occupation: formData.get('occupation') || undefined,
          inChurchDirectory: formData.get('inChurchDirectory') === 'on',
        }),
      });
      setProfile(updated);
      await refreshProfile();
      setSaved(true);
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
            <div className="mb-4 rounded-md border border-dashed border-ink/15 px-4 py-3 text-sm text-ink-soft">
              Name, email, and date of birth require admin approval to change —{' '}
              <a href="/contact" className="font-medium text-navy hover:underline">
                contact the church office
              </a>{' '}
              to update those.
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input label="First name" defaultValue={profile.firstName} disabled />
              <Input label="Last name" defaultValue={profile.lastName} disabled />
              <Input label="Email" defaultValue={profile.email} disabled />
              <Input name="phone" label="Phone" defaultValue={profile.phone ?? ''} />
              <Input name="alternativePhone" label="Alternative phone" defaultValue={profile.alternativePhone ?? ''} />
              <Input name="address" label="Address" defaultValue={profile.address ?? ''} />
              <Input name="occupation" label="Occupation" defaultValue={profile.occupation ?? ''} />
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="inChurchDirectory" defaultChecked={profile.inChurchDirectory} className="h-4 w-4 rounded border-ink/30" />
                List my name and photo in the church directory
              </label>
              {saved && <p className="text-sm text-green-700">Saved.</p>}
              <Button type="submit" intent="primary" disabled={isSubmitting}>
                {isSubmitting ? 'Saving…' : 'Save Changes'}
              </Button>
            </form>
          </CardBody>
        </Card>

        <MyHousehold surname={profile.lastName} />
      </div>
    </Container>
  );
}
