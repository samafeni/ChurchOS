'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Container, Card, CardBody, Input, Textarea, Select, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

const CERTIFICATE_TYPE_OPTIONS = [
  'BAPTISM',
  'FOUNDATION_CLASS',
  'WORKERS_IN_TRAINING',
  'MINISTERS_IN_TRAINING',
  'SCHOOL_OF_PRAYER',
  'RAPHA_NATIONS_HEALING',
  'MINISTRY_TEAM_TRAINING',
  'MEMBERSHIP_WELCOME',
].map((v) => ({ value: v, label: v.replace(/_/g, ' ') }));

const CERTIFICATE_DESIGN_OPTIONS = [
  { value: 'A_OFFICIAL_RCCG', label: 'A — Official RCCG' },
  { value: 'B_SIMPLE_PROFESSIONAL', label: 'B — Simple Professional' },
  { value: 'C_MEMBERSHIP_WELCOME', label: 'C — Membership Welcome' },
];

export default function NewCoursePage() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setIsSubmitting(true);

    try {
      const course = await portalFetch<{ id: string }>('/training/courses', {
        method: 'POST',
        body: JSON.stringify({
          name: formData.get('name'),
          description: formData.get('description') || undefined,
          certificateType: formData.get('certificateType'),
          certificateDesign: formData.get('certificateDesign'),
          requiresInvitation: formData.get('requiresInvitation') === 'on',
        }),
      });
      router.push(`/admin/training/${course.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">Add Course</h1>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input name="name" label="Course name" required />
              <Textarea name="description" label="Description" />
              <Select name="certificateType" label="Certificate type" options={CERTIFICATE_TYPE_OPTIONS} required />
              <Select name="certificateDesign" label="Certificate design" options={CERTIFICATE_DESIGN_OPTIONS} required />
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="requiresInvitation" className="h-4 w-4 rounded border-ink/20" />
                Invitation only
              </label>

              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating…' : 'Create Course'}
                </Button>
                <Button type="button" intent="secondary" onClick={() => router.push('/admin/training')}>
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
