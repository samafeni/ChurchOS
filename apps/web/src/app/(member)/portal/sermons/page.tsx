'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, PlayCircle } from 'lucide-react';
import { Container, Card, CardBody, EmptyState, buttonVariants, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface SermonRef {
  id: string;
  title: string;
  series: { name: string } | null;
  speaker: { name: string } | null;
}

interface ProgressEntry {
  watchedSeconds: number;
  sermon: SermonRef;
}

interface FavoriteEntry {
  sermon: SermonRef;
}

export default function MySermonsPage() {
  const { portalFetch } = usePortalApi();
  const [continueWatching, setContinueWatching] = useState<ProgressEntry[] | null>(null);
  const [favorites, setFavorites] = useState<FavoriteEntry[] | null>(null);

  useEffect(() => {
    portalFetch<ProgressEntry[]>('/sermons/me/continue-watching').then(setContinueWatching);
    portalFetch<FavoriteEntry[]>('/sermons/me/favorites').then(setFavorites);
  }, [portalFetch]);

  if (!continueWatching || !favorites) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading sermons" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">My Sermons</h1>
        <Link href="/watch" className={buttonVariants({ intent: 'secondary', size: 'sm' })}>
          Full Archive
        </Link>
      </div>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Continue Watching</h2>
        {continueWatching.length === 0 ? (
          <EmptyState icon={<PlayCircle className="h-8 w-8 text-ink-faint" />} title="Nothing in progress" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {continueWatching.map((entry) => (
              <Link key={entry.sermon.id} href={`/portal/sermons/${entry.sermon.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardBody>
                    <p className="font-medium text-ink">{entry.sermon.title}</p>
                    {entry.sermon.speaker && <p className="text-sm text-ink-soft">{entry.sermon.speaker.name}</p>}
                  </CardBody>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Favourites</h2>
        {favorites.length === 0 ? (
          <EmptyState icon={<Heart className="h-8 w-8 text-ink-faint" />} title="No favourites yet" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.map((entry) => (
              <Link key={entry.sermon.id} href={`/portal/sermons/${entry.sermon.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardBody>
                    <p className="font-medium text-ink">{entry.sermon.title}</p>
                    {entry.sermon.speaker && <p className="text-sm text-ink-soft">{entry.sermon.speaker.name}</p>}
                  </CardBody>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </Container>
  );
}
