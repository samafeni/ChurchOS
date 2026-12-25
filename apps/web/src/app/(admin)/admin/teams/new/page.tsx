'use client';

import { FormEvent, Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMinistryNames, KIND_PATH, type GroupKind } from '@/lib/ministry-names';
import { Container, Card, CardBody, Input, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

export default function NewTeamPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense>
      <NewTeamForm />
    </Suspense>
  );
}

function NewTeamForm() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const names = useMinistryNames();
  const asked = useSearchParams().get('kind');
  const [kind, setKind] = useState<GroupKind>(asked === 'FELLOWSHIP' || asked === 'COMMUNITY' ? asked : 'DEPARTMENT');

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
        <h1 className="font-display text-2xl font-semibold text-ink">Add a ministry group</h1>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-[15px] text-ink">What is it?</legend>
                {([['DEPARTMENT', names.department, `Led by a ${names.headDepartment}, e.g. Choir, Ushering, Children`], ['FELLOWSHIP', names.fellowship, `Led by a ${names.headFellowship}; members are added by hand`], ['COMMUNITY', names.community, `Led by a ${names.headCommunity}, e.g. evangelism, food bank, community visits`]] as const).map(([v, l, d]) => (
                  <label key={v} className="flex items-start gap-3 rounded-md border border-ink/10 p-3">
                    <input type="radio" name="kind" className="mt-1 h-4 w-4" checked={kind === v} onChange={() => setKind(v)} />
                    <span><span className="font-medium text-ink">{l}</span><br /><span className="text-sm text-ink-soft">{d}</span></span>
                  </label>
                ))}
              </fieldset>
              <Input name="name" label="Name" placeholder={kind === 'FELLOWSHIP' ? 'e.g. Married Couples Fellowship' : kind === 'COMMUNITY' ? 'e.g. Street Evangelism' : 'e.g. Ushers'} required />
              <Input name="description" label="Short description (optional)" />
              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating…' : 'Create'}
                </Button>
                <Button type="button" intent="secondary" onClick={() => router.push(KIND_PATH[kind])}>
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
