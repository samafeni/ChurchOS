'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Container, Card, CardBody, Input, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

export default function NewTeamPage() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setIsSubmitting(true);

    try {
      const team = await portalFetch<{ id: string }>('/ministry-teams', {
        method: 'POST',
        body: JSON.stringify({ name: formData.get('name') }),
      });
      router.push(`/admin/teams/${team.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">Add Ministry Team</h1>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input name="name" label="Team name" placeholder="e.g. Ushers" required />
              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating…' : 'Create Team'}
                </Button>
                <Button type="button" intent="secondary" onClick={() => router.push('/admin/teams')}>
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
