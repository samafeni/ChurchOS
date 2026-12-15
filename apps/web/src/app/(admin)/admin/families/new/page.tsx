'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Container, Card, CardBody, Input, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { church } from '@churchos/church-config';

export default function NewFamilyPage() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const family = await portalFetch<{ id: string }>('/families', {
        method: 'POST',
        body: JSON.stringify({ householdName: formData.get('householdName') }),
      });
      router.push(`/admin/families/${family.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">Add Household</h1>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input name="householdName" label="Household name" placeholder={`e.g. The ${church.seed.pastorLastName} Family`} required />
              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating…' : 'Create Household'}
                </Button>
                <Button type="button" intent="secondary" onClick={() => router.push('/admin/families')}>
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
