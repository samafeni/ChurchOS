'use client';

import { useEffect, useState } from 'react';
import { Download, Heart } from 'lucide-react';
import { Container, Card, CardBody, Badge, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { SermonImpact } from '@/components/sermons/SermonImpact';

interface SermonDetail {
  id: string;
  title: string;
  bunnyVideoId: string;
  notes: string | null;
  allowDownload: boolean;
  allowReactions: boolean;
  allowComments: boolean;
  series: { name: string } | null;
  speaker: { name: string } | null;
}

const REACTIONS: { type: string; emoji: string }[] = [
  { type: 'PRAY', emoji: '🙏' },
  { type: 'FIRE', emoji: '🔥' },
  { type: 'IDEA', emoji: '💡' },
  { type: 'HEART', emoji: '❤️' },
];

const BUNNY_LIBRARY_ID = process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID;

export default function PortalSermonDetailPage({ params }: { params: { id: string } }) {
  const { portalFetch } = usePortalApi();
  const [sermon, setSermon] = useState<SermonDetail | null>(null);
  const [isFavorited, setIsFavorited] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);

  useEffect(() => {
    portalFetch<SermonDetail>(`/sermons/${params.id}`).then(setSermon);
  }, [portalFetch, params.id]);

  async function react(type: string) {
    await portalFetch(`/sermons/${params.id}/reactions`, { method: 'POST', body: JSON.stringify({ type }) });
  }

  async function toggleFavorite() {
    const result = await portalFetch<{ favorited: boolean }>(`/sermons/${params.id}/favorite`, { method: 'POST' });
    setIsFavorited(result.favorited);
  }

  async function requestDownload() {
    try {
      const result = await portalFetch<{ remaining: number }>(`/sermons/${params.id}/download`, { method: 'POST' });
      setDownloadMessage(`Download started — ${result.remaining} left for this sermon.`);
    } catch {
      setDownloadMessage('Download limit reached for this sermon.');
    }
  }

  if (!sermon) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading sermon" />
      </Container>
    );
  }

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-3xl">
        <div className="aspect-video overflow-hidden rounded-md bg-ink">
          <iframe
            className="h-full w-full"
            src={`https://iframe.mediadelivery.net/embed/${BUNNY_LIBRARY_ID}/${sermon.bunnyVideoId}`}
            title={sermon.title}
            allow="accelerometer; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>

        <h1 className="mt-6 font-display text-2xl font-semibold text-ink">{sermon.title}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {sermon.series && <Badge tone="navy">{sermon.series.name}</Badge>}
          {sermon.speaker && <Badge tone="neutral">{sermon.speaker.name}</Badge>}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4">
          {sermon.allowReactions &&
            REACTIONS.map((r) => (
              <button key={r.type} onClick={() => react(r.type)} className="text-2xl transition-transform hover:scale-110" aria-label={r.type}>
                {r.emoji}
              </button>
            ))}
          <button onClick={toggleFavorite} className="flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-navy">
            <Heart className={isFavorited ? 'h-5 w-5 fill-red text-red' : 'h-5 w-5'} /> Favourite
          </button>
          {sermon.allowDownload && (
            <button onClick={requestDownload} className="flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-navy">
              <Download className="h-5 w-5" /> Download
            </button>
          )}
        </div>
        {downloadMessage && <p className="mt-2 text-sm text-ink-soft">{downloadMessage}</p>}

        {sermon.notes && (
          <Card className="mt-6">
            <CardBody>
              <p className="whitespace-pre-line text-ink-soft">{sermon.notes}</p>
            </CardBody>
          </Card>
        )}

        <SermonImpact sermonId={sermon.id} title={sermon.title} />
      </div>
    </Container>
  );
}
