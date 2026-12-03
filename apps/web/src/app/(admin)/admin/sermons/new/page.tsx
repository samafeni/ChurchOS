'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Container, Card, CardBody, Input, Textarea, Select, Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface Series {
  id: string;
  name: string;
}

interface Speaker {
  id: string;
  name: string;
}

export default function NewSermonPage() {
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const [series, setSeries] = useState<Series[] | null>(null);
  const [speakers, setSpeakers] = useState<Speaker[] | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([portalFetch<Series[]>('/sermons/series'), portalFetch<Speaker[]>('/sermons/speakers')]).then(
      ([seriesData, speakerData]) => {
        setSeries(seriesData);
        setSpeakers(speakerData);
      },
    );
  }, [portalFetch]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setIsSubmitting(true);

    try {
      const sermon = await portalFetch<{ id: string }>('/sermons', {
        method: 'POST',
        body: JSON.stringify({
          title: formData.get('title'),
          youtube: formData.get('youtube') || undefined,
          bunnyVideoId: formData.get('bunnyVideoId') || undefined,
          notes: formData.get('notes') || undefined,
          topic: formData.get('topic') || undefined,
          seriesId: formData.get('seriesId') || undefined,
          speakerId: formData.get('speakerId') || undefined,
        }),
      });
      router.push(`/admin/sermons/${sermon.id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!series || !speakers) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading" />
      </Container>
    );
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">Add Sermon</h1>

        <Card className="mt-6">
          <CardBody>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <Input name="title" label="Title" required />
              <Input name="youtube" label="YouTube link" placeholder="https://www.youtube.com/watch?v=…" />
              <Input name="bunnyVideoId" label="or Bunny.net video ID" />
              <Input name="topic" label="Topic" />
              <Textarea name="notes" label="Notes" />
              <Select
                name="seriesId"
                label="Series (optional)"
                options={[{ value: '', label: 'No series' }, ...series.map((s) => ({ value: s.id, label: s.name }))]}
              />
              <Select
                name="speakerId"
                label="Speaker (optional)"
                options={[{ value: '', label: 'No speaker' }, ...speakers.map((s) => ({ value: s.id, label: s.name }))]}
              />

              <div className="flex gap-3">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating…' : 'Create Sermon'}
                </Button>
                <Button type="button" intent="secondary" onClick={() => router.push('/admin/sermons')}>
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
