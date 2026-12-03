'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Container, Card, CardHeader, CardBody, Input, Textarea, Select, Button, Badge, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';

interface AdminSermonDetail {
  id: string;
  title: string;
  bunnyVideoId: string | null;
  youtubeVideoId: string | null;
  notes: string | null;
  topic: string | null;
  seriesId: string | null;
  speakerId: string | null;
  allowDownload: boolean;
  allowReactions: boolean;
  allowComments: boolean;
  isPublic: boolean;
  publishedAt: string | null;
}

interface Series {
  id: string;
  name: string;
}

interface Speaker {
  id: string;
  name: string;
}

export default function AdminSermonDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { portalFetch } = usePortalApi();

  const [sermon, setSermon] = useState<AdminSermonDetail | null>(null);
  const [series, setSeries] = useState<Series[] | null>(null);
  const [speakers, setSpeakers] = useState<Speaker[] | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const [sermons, seriesData, speakerData] = await Promise.all([
      portalFetch<AdminSermonDetail[]>('/sermons'),
      portalFetch<Series[]>('/sermons/series'),
      portalFetch<Speaker[]>('/sermons/speakers'),
    ]);
    const found = sermons.find((s) => s.id === id);
    if (found) setSermon(found);
    setSeries(seriesData);
    setSpeakers(speakerData);
  }, [portalFetch, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const formData = new FormData(event.currentTarget);
    await portalFetch(`/sermons/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        title: formData.get('title'),
        youtube: (formData.get('youtube') as string) || undefined,
        bunnyVideoId: (formData.get('bunnyVideoId') as string) || undefined,
        notes: formData.get('notes') || undefined,
        topic: formData.get('topic') || undefined,
        seriesId: formData.get('seriesId') || undefined,
        speakerId: formData.get('speakerId') || undefined,
        allowDownload: formData.get('allowDownload') === 'on',
        allowReactions: formData.get('allowReactions') === 'on',
        allowComments: formData.get('allowComments') === 'on',
        isPublic: formData.get('isPublic') === 'on',
      }),
    });
    setSaved(true);
    await load();
  }

  async function handlePublish() {
    await portalFetch(`/sermons/${id}/publish`, { method: 'POST' });
    await load();
  }

  if (!sermon || !series || !speakers) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading sermon" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{sermon.title}</h1>
          <Badge tone={sermon.publishedAt ? 'green' : 'neutral'} className="mt-2">
            {sermon.publishedAt ? `Published ${formatDate(sermon.publishedAt)}` : 'Draft'}
          </Badge>
        </div>
        {!sermon.publishedAt && <Button onClick={handlePublish}>Publish</Button>}
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Details</h2>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input name="title" label="Title" defaultValue={sermon.title} required />
            <Input name="youtube" label="YouTube link or video ID" defaultValue={sermon.youtubeVideoId ?? ''} />
            <Input name="bunnyVideoId" label="or Bunny.net video ID" defaultValue={sermon.bunnyVideoId ?? ''} />
            <Input name="topic" label="Topic" defaultValue={sermon.topic ?? ''} />
            <Textarea name="notes" label="Notes" defaultValue={sermon.notes ?? ''} />
            <Select
              name="seriesId"
              label="Series"
              defaultValue={sermon.seriesId ?? ''}
              options={[{ value: '', label: 'No series' }, ...series.map((s) => ({ value: s.id, label: s.name }))]}
            />
            <Select
              name="speakerId"
              label="Speaker"
              defaultValue={sermon.speakerId ?? ''}
              options={[{ value: '', label: 'No speaker' }, ...speakers.map((s) => ({ value: s.id, label: s.name }))]}
            />

            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="isPublic" defaultChecked={sermon.isPublic} className="h-4 w-4 rounded border-ink/20" />
              Visible to public
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="allowDownload" defaultChecked={sermon.allowDownload} className="h-4 w-4 rounded border-ink/20" />
              Allow downloads
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="allowReactions" defaultChecked={sermon.allowReactions} className="h-4 w-4 rounded border-ink/20" />
              Allow reactions
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="allowComments" defaultChecked={sermon.allowComments} className="h-4 w-4 rounded border-ink/20" />
              Allow comments
            </label>

            {saved && <p className="text-sm text-green-700">Saved.</p>}
            <div>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </Container>
  );
}
