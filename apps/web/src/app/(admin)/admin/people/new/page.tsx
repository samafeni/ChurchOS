'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Container, Card, CardBody, Input, Select, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

const GENDER_OPTIONS = [
  { value: '', label: 'Choose…' },
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
];

const MARITAL_CHOICES = [
  { value: '', label: 'Choose…' },
  { value: 'SINGLE', label: 'Single' },
  { value: 'MARRIED', label: 'Married' },
  { value: 'WIDOWED', label: 'Widowed' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'SEPARATED', label: 'Separated' },
];

export default function NewPersonPage() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const person = await portalFetch<{ id: string }>('/people', {
        method: 'POST',
        body: JSON.stringify({
          firstName: formData.get('firstName'),
          lastName: formData.get('lastName'),
          email: formData.get('email'),
          phone: formData.get('phone') || undefined,
          gender: formData.get('gender'),
          maritalStatus: formData.get('maritalStatus'),
          dateOfBirth: formData.get('dateOfBirth') || undefined,
        }),
      });
      router.push(`/admin/people/${person.id}`);
    } catch {
      setError('Could not create this person — check the email is unique and try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">Add Person</h1>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input name="firstName" label="First name" required />
              <Input name="lastName" label="Last name" required />
              <Input name="email" type="email" label="Email" required />
              <Input name="phone" type="tel" label="Phone" />
              <Select name="gender" label="Gender" options={GENDER_OPTIONS} defaultValue="" required />
              <Select name="maritalStatus" label="Marital status" options={MARITAL_CHOICES} defaultValue="" required />
              <Input name="dateOfBirth" type="date" label="Date of birth" />

              {error && <p className="text-sm text-red-700">{error}</p>}

              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating…' : 'Create Person'}
                </Button>
                <Button type="button" intent="secondary" onClick={() => router.push('/admin/people')}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      </div>
    </Container>
  );
}
