import { EmptyState } from '@/components/ui';
import { PageHero, Accent, SectionTitle } from '@/components/layout/PageHero';
import { churchProfile } from '@/lib/church-profile';
import { BrandIcon } from '@/components/layout/SocialIcons';
import { serverFetch } from '@/lib/server-api';
import { SermonArchive, type ArchiveSermon } from '@/components/watch/SermonArchive';
import { PlayCircle } from 'lucide-react';
import type { SermonLiveStatus } from '@churchos/shared-types';

export const metadata = { title: 'Watch — RCCG Carlisle Prayer Chapel' };

export default async function WatchPage() {
  const [status, sermons] = await Promise.all([
    serverFetch<SermonLiveStatus>('/sermons/live-status', { isLive: false, youtubeVideoId: null, latestVodSermonId: null }),
    serverFetch<ArchiveSermon[]>('/sermons?limit=1000', []),
  ]);

  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="WATCH"
        title={<>Worship with us, <Accent>wherever you are.</Accent></>}
        image={{ src: '/images/worship-hands.jpg', alt: 'The congregation worshipping with hands raised at a Sunday service', position: 'center 35%' }}
        lede="Join us on Sundays, or catch up on the sermon archive."
      >
        <a href={churchProfile.socials[0].href} target="_blank" rel="noopener noreferrer" className="btn-square bg-ivory px-6 py-3.5 text-[17px] font-semibold text-midnight">
          <BrandIcon brand="youtube" className="h-5 w-5 text-[#FF0000]" />
          Subscribe on YouTube
        </a>
      </PageHero>
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-5 py-12 md:px-8 md:py-20">

      <section>
        <SectionTitle eyebrow="LIVE" title="Sunday service" className="mb-6" />
        <div>
          <div>
            {status.isLive && status.youtubeVideoId ? (
              <div className="aspect-video overflow-hidden rounded-2xl">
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
                icon={<PlayCircle className="h-8 w-8 text-brass-dark" />}
                title="We're not live right now"
                description="Join us on Sunday: Solemn Service at 10am, Celebration Service at 11am."
              />
            )}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="ARCHIVE" title="Past sermons" className="mb-6" />
        <SermonArchive sermons={sermons} />
      </section>
      </div>
    </main>
  );
}
