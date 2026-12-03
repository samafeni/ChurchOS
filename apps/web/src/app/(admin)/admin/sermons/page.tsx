'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Container, Card, CardHeader, CardBody, Input, Button, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';

interface AdminSermon {
  id: string;
  title: string;
  topic: string | null;
  publishedAt: string | null;
  series: { name: string } | null;
  speaker: { name: string } | null;
}

interface Series {
  id: string;
  name: string;
}

interface Speaker {
  id: string;
  name: string;
}

export default function AdminSermonsPage() {
  const { portalFetch } = usePortalApi();
  const [sermons, setSermons] = useState<AdminSermon[] | null>(null);
  const [series, setSeries] = useState<Series[] | null>(null);
  const [speakers, setSpeakers] = useState<Speaker[] | null>(null);

  const load = useCallback(async () => {
    const [sermonData, seriesData, speakerData] = await Promise.all([
      portalFetch<AdminSermon[]>('/sermons'),
      portalFetch<Series[]>('/sermons/series'),
      portalFetch<Speaker[]>('/sermons/speakers'),
    ]);
    setSermons(sermonData);
    setSeries(seriesData);
    setSpeakers(speakerData);
  }, [portalFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  async function syncYoutube() {
    setSyncMsg('Checking YouTube…');
    try {
      const r = await portalFetch<{ added: number; skipped: number }>('/sermons/youtube-sync', { method: 'POST' });
      setSyncMsg(r.added ? `Added ${r.added} new ${r.added === 1 ? 'recording' : 'recordings'} from YouTube.` : 'Up to date: nothing new on YouTube.');
      await load();
    } catch {
      setSyncMsg('Could not reach YouTube. Try again later.');
    }
  }

  async function handleAddSeries(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    await portalFetch('/sermons/series', { method: 'POST', body: JSON.stringify({ name: formData.get('name') }) });
    form.reset();
    await load();
  }

  async function handleAddSpeaker(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    await portalFetch('/sermons/speakers', { method: 'POST', body: JSON.stringify({ name: formData.get('name') }) });
    form.reset();
    await load();
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Sermons</h1>
        <div className="flex flex-wrap items-center gap-3">
          {syncMsg && <span className="text-sm text-ink-soft">{syncMsg}</span>}
          <Button intent="secondary" onClick={syncYoutube}>Check YouTube now</Button>
          <Link href="/admin/sermons/new">
            <Button>Add Sermon</Button>
          </Link>
        </div>
      </div>
      <p className="-mt-3 text-sm text-ink-soft">New recordings on the church YouTube channel (10 minutes or longer) are added automatically every few hours.</p>

      {!sermons ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading sermons" />
        </div>
      ) : sermons.length === 0 ? (
        <EmptyState title="No sermons yet" description="Add a sermon to start building the archive." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Series</th>
                <th className="px-4 py-3 font-medium">Speaker</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {sermons.map((sermon) => (
                <tr key={sermon.id} className="border-b border-ink/5 last:border-0 hover:bg-navy-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/sermons/${sermon.id}`} className="font-medium text-ink">
                      {sermon.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{sermon.series?.name ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-soft">{sermon.speaker?.name ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge tone={sermon.publishedAt ? 'green' : 'neutral'}>
                      {sermon.publishedAt ? `Published ${formatDate(sermon.publishedAt)}` : 'Draft'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="font-display text-lg font-semibold text-ink">Series</h2>
          </CardHeader>
          <CardBody className="flex flex-col gap-3">
            <ul className="flex flex-col gap-1">
              {series?.map((s) => (
                <li key={s.id} className="text-sm text-ink-soft">{s.name}</li>
              ))}
            </ul>
            <form onSubmit={handleAddSeries} className="flex items-end gap-2">
              <div className="flex-1">
                <Input name="name" label="New series" />
              </div>
              <Button type="submit" size="sm">Add</Button>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-display text-lg font-semibold text-ink">Speakers</h2>
          </CardHeader>
          <CardBody className="flex flex-col gap-3">
            <ul className="flex flex-col gap-1">
              {speakers?.map((s) => (
                <li key={s.id} className="text-sm text-ink-soft">{s.name}</li>
              ))}
            </ul>
            <form onSubmit={handleAddSpeaker} className="flex items-end gap-2">
              <div className="flex-1">
                <Input name="name" label="New speaker" />
              </div>
              <Button type="submit" size="sm">Add</Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </Container>
  );
}
