'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, PlayCircle } from 'lucide-react';
import { Card, CardBody, Select, EmptyState } from '@/components/ui';

export interface ArchiveSermon {
  id: string;
  title: string;
  topic: string | null;
  publishedAt: string | null;
  allowDownload: boolean;
  series: { id: string; name: string } | null;
  speaker: { id: string; name: string } | null;
}

// Filter: Speaker, Series, Date, Topic (§6.5) — done client-side over the
// already-fetched list rather than a round-trip per filter change. Fine at
// a single church's sermon volume; revisit if this ever needs pagination.
export function SermonArchive({ sermons }: { sermons: ArchiveSermon[] }) {
  const [seriesFilter, setSeriesFilter] = useState('ALL');
  const [speakerFilter, setSpeakerFilter] = useState('ALL');

  const seriesOptions = useMemo(() => {
    const unique = new Map(sermons.filter((s) => s.series).map((s) => [s.series!.id, s.series!.name]));
    return [{ value: 'ALL', label: 'All series' }, ...Array.from(unique, ([value, label]) => ({ value, label }))];
  }, [sermons]);

  const speakerOptions = useMemo(() => {
    const unique = new Map(sermons.filter((s) => s.speaker).map((s) => [s.speaker!.id, s.speaker!.name]));
    return [{ value: 'ALL', label: 'All speakers' }, ...Array.from(unique, ([value, label]) => ({ value, label }))];
  }, [sermons]);

  const filtered = sermons.filter(
    (s) =>
      (seriesFilter === 'ALL' || s.series?.id === seriesFilter) &&
      (speakerFilter === 'ALL' || s.speaker?.id === speakerFilter),
  );

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Series" options={seriesOptions} value={seriesFilter} onChange={(e) => setSeriesFilter(e.target.value)} />
        <Select label="Speaker" options={speakerOptions} value={speakerFilter} onChange={(e) => setSpeakerFilter(e.target.value)} />
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={<PlayCircle className="h-8 w-8 text-ink-faint" />}
            title="No sermons match those filters"
            description="Try a different series or speaker."
          />
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((sermon) => (
            <Card key={sermon.id} className="flex flex-col">
              <CardBody className="flex flex-1 flex-col gap-2">
                <p className="font-display text-[21px] font-semibold text-ink">{sermon.title}</p>
                {sermon.series && <p className="text-[15px] text-ink-soft">{sermon.series.name}</p>}
                {sermon.speaker && <p className="text-[15px] text-ink-soft">{sermon.speaker.name}</p>}
                <div className="mt-auto flex items-center gap-3 pt-2">
                  <Link href={`/watch/${sermon.id}`} className="inline-flex items-center gap-1.5 text-[15px] font-medium text-navy hover:underline">
                    <PlayCircle className="h-4 w-4" /> Watch
                  </Link>
                  {sermon.allowDownload && (
                    <span className="inline-flex items-center gap-1.5 text-[15px] text-ink-soft">
                      <Download className="h-4 w-4" /> Download
                    </span>
                  )}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
