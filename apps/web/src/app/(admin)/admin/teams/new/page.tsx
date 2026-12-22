'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Container, Card, CardBody, Input, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

export default function NewTeamPage() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [kind, setKind] = useState<'DEPARTMENT' | 'FELLOWSHIP'>('DEPARTMENT');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setIsSubmitting(true);

    try {
      const team = await portalFetch<{ id: string }>('/ministry-teams', {
        method: 'POST',
        body: JSON.stringify({ name: formData.get('name'), kind, description: formData.get('description') || undefined }),
      });
      router.push(`/admin/teams/${team.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">Add a department or fellowship</h1>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-[15px] text-ink">What is it?</legend>
                {([['DEPARTMENT', 'Department', 'Led by a Head of Department (HOD), e.g. Choir, Ushering, Children'], ['FELLOWSHIP', 'Fellowship', 'Led by a Head of Fellowship; members are added by hand']] as const).map(([v, l, d]) => (
                  <label key={v} className="flex items-start gap-3 rounded-md border border-ink/10 p-3">
                    <input type="radio" name="kind" className="mt-1 h-4 w-4" checked={kind === v} onChange={() => setKind(v)} />
                    <span><span className="font-medium text-ink">{l}</span><br /><span className="text-sm text-ink-soft">{d}</span></span>
                  </label>
                ))}
              </fieldset>
              <Input name="name" label="Name" placeholder={kind === 'FELLOWSHIP' ? 'e.g. Married Couples Fellowship' : 'e.g. Ushers'} required />
              <Input name="description" label="Short description (optional)" />
              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating…' : 'Create'}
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
