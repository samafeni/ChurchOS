'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { PlayCircle, Search } from 'lucide-react';
import { Select, EmptyState } from '@/components/ui';

export interface ArchiveSermon {
  id: string;
  title: string;
  topic: string | null;
  publishedAt: string | null;
  allowDownload: boolean;
  youtubeVideoId?: string | null;
  durationSeconds?: number | null;
  series: { id: string; name: string } | null;
  speaker: { id: string; name: string } | null;
}

const PAGE = 24;

const ukDate = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const length = (s?: number | null) => {
  if (!s) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m} min`;
};

// The whole archive is fetched once and filtered here: series, speaker,
// year and a title search, shown 24 at a time.
export function SermonArchive({ sermons }: { sermons: ArchiveSermon[] }) {
  const [seriesFilter, setSeriesFilter] = useState('ALL');
  const [speakerFilter, setSpeakerFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  const seriesOptions = useMemo(() => {
    const unique = new Map(sermons.filter((s) => s.series).map((s) => [s.series!.id, s.series!.name]));
    return [{ value: 'ALL', label: 'All series' }, ...Array.from(unique, ([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label))];
  }, [sermons]);

  const speakerOptions = useMemo(() => {
    const unique = new Map(sermons.filter((s) => s.speaker).map((s) => [s.speaker!.id, s.speaker!.name]));
    return [{ value: 'ALL', label: 'All speakers' }, ...Array.from(unique, ([value, label]) => ({ value, label }))];
  }, [sermons]);

  const yearOptions = useMemo(() => {
    const years = [...new Set(sermons.filter((s) => s.publishedAt).map((s) => s.publishedAt!.slice(0, 4)))].sort().reverse();
    return [{ value: 'ALL', label: 'All years' }, ...years.map((y) => ({ value: y, label: y }))];
  }, [sermons]);

  const q = query.trim().toLowerCase();
  const filtered = sermons.filter(
    (s) =>
      (seriesFilter === 'ALL' || s.series?.id === seriesFilter) &&
      (speakerFilter === 'ALL' || s.speaker?.id === speakerFilter) &&
      (yearFilter === 'ALL' || s.publishedAt?.startsWith(yearFilter)) &&
      (!q || s.title.toLowerCase().includes(q) || s.series?.name.toLowerCase().includes(q)),
  );
  const reset = () => setShown(PAGE);

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[15px] font-medium text-ink">Search</span>
          <span className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                reset();
              }}
              placeholder="Title or topic"
              className="w-full rounded-lg border border-ink/15 bg-white py-2.5 pl-9 pr-3 text-[16px] text-ink focus:border-brass focus:outline-none"
            />
          </span>
        </label>
        <Select label="Series" options={seriesOptions} value={seriesFilter} onChange={(e) => { setSeriesFilter(e.target.value); reset(); }} />
        <Select label="Speaker" options={speakerOptions} value={speakerFilter} onChange={(e) => { setSpeakerFilter(e.target.value); reset(); }} />
        <Select label="Year" options={yearOptions} value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); reset(); }} />
      </div>

      <p className="mt-4 text-[15px] text-ink-soft">{filtered.length} {filtered.length === 1 ? 'recording' : 'recordings'}</p>

      {filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<PlayCircle className="h-8 w-8 text-ink-faint" />} title="No sermons match those filters" description="Try a different search, series or year." />
        </div>
      ) : (
        <>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, shown).map((sermon) => (
              <Link key={sermon.id} href={`/watch/${sermon.id}`} className="group flex flex-col overflow-hidden rounded-2xl border border-ivory-line bg-white transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="relative aspect-video bg-midnight">
                  {sermon.youtubeVideoId ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`https://i.ytimg.com/vi/${sermon.youtubeVideoId}/mqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <PlayCircle className="h-10 w-10 text-brass-light" aria-hidden />
                    </div>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-midnight/0 transition group-hover:bg-midnight/30">
                    <PlayCircle className="h-12 w-12 text-ivory opacity-0 drop-shadow transition group-hover:opacity-100" aria-hidden />
                  </span>
                  {sermon.durationSeconds ? (
                    <span className="absolute bottom-2 right-2 rounded bg-midnight/85 px-2 py-0.5 text-[13px] font-medium text-ivory">{length(sermon.durationSeconds)}</span>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-5">
                  {sermon.series && <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-forest">{sermon.series.name}</p>}
                  <p className="font-display text-[20px] font-semibold leading-snug text-midnight">{sermon.title}</p>
                  <p className="mt-auto pt-1 text-[15px] text-ink-soft">
                    {ukDate(sermon.publishedAt)}
                    {sermon.speaker ? ` · ${sermon.speaker.name}` : ''}
                  </p>
                </div>
              </Link>
            ))}
          </div>
          {shown < filtered.length && (
            <div className="mt-8 flex justify-center">
              <button onClick={() => setShown((n) => n + PAGE)} className="btn-square border border-midnight/20 bg-white px-6 py-3 text-[16px] font-semibold text-midnight hover:border-brass">
                Show more ({filtered.length - shown} left)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
