import Link from 'next/link';
import { PlayCircle } from 'lucide-react';
import { Container, Card, CardBody, EmptyState, buttonVariants } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';
import type { SermonLiveStatus } from '@churchos/shared-types';

export async function WatchSection() {
  const status = await serverFetch<SermonLiveStatus>('/sermons/live-status', {
    isLive: false,
    youtubeVideoId: null,
    latestVodSermonId: null,
  });

  return (
    <Container className="py-12">
      <h2 className="mb-4 font-display text-2xl font-semibold text-ink uppercase tracking-[0.01em]">Watch</h2>
      <Card>
        <CardBody>
          {status.isLive && status.youtubeVideoId ? (
            <div className="aspect-video overflow-hidden rounded-md">
              <iframe
                className="h-full w-full"
                src={`https://www.youtube.com/embed/${status.youtubeVideoId}?autoplay=1`}
                title="Live service"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : status.latestVodSermonId ? (
            <Link href={`/watch/${status.latestVodSermonId}`} className="block">
              <EmptyState
                icon={<PlayCircle className="h-8 w-8 text-navy" />}
                title="Watch our latest sermon"
                description="Tap to continue to the full sermon archive."
              />
            </Link>
          ) : (
            <EmptyState
              icon={<PlayCircle className="h-8 w-8 text-ink-faint" />}
              title="No sermons uploaded yet"
              description="Check back after our next service — sermons are usually posted the same day."
              action={
                <Link href="/watch" className={buttonVariants({ intent: 'secondary', size: 'sm' })}>
                  Visit the archive
                </Link>
              }
            />
          )}
        </CardBody>
      </Card>
    </Container>
  );
}
