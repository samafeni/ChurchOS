import { Container, Card, CardBody, EmptyState } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';
import { SermonArchive, type ArchiveSermon } from '@/components/watch/SermonArchive';
import { PlayCircle } from 'lucide-react';
import type { SermonLiveStatus } from '@churchos/shared-types';

export const metadata = { title: 'Watch — RCCG Carlisle Prayer Chapel' };

export default async function WatchPage() {
  const [status, sermons] = await Promise.all([
    serverFetch<SermonLiveStatus>('/sermons/live-status', { isLive: false, youtubeVideoId: null, latestVodSermonId: null }),
    serverFetch<ArchiveSermon[]>('/sermons?limit=100', []),
  ]);

  return (
    <Container className="flex flex-col gap-10 py-12">
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Watch</h1>
        <p className="mt-2 text-ink-soft">Join us live on Sundays, or catch up on the full sermon archive.</p>
      </div>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold text-ink">Live</h2>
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
            ) : (
              <EmptyState
                icon={<PlayCircle className="h-8 w-8 text-ink-faint" />}
                title="We're not live right now"
                description="Join us Sundays at 11:30am — or watch the latest sermon below in the meantime."
              />
            )}
          </CardBody>
        </Card>
      </section>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold text-ink">Archive</h2>
        <SermonArchive sermons={sermons} />
      </section>
    </Container>
  );
}
