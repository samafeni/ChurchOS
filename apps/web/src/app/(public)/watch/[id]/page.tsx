import { notFound } from 'next/navigation';
import { Container, Card, CardBody, Badge } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';
import { SermonImpact } from '@/components/sermons/SermonImpact';

interface SermonDetail {
  id: string;
  title: string;
  bunnyVideoId: string;
  notes: string | null;
  topic: string | null;
  series: { name: string } | null;
  speaker: { name: string } | null;
}

const BUNNY_LIBRARY_ID = process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID;

export default async function SermonDetailPage({ params }: { params: { id: string } }) {
  const sermon = await serverFetch<SermonDetail | null>(`/sermons/${params.id}`, null);
  if (!sermon) notFound();

  return (
    <Container className="py-14 md:py-20">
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

        <h1 className="mt-6 font-display text-[34px] font-semibold leading-tight text-midnight uppercase tracking-[0.01em]">{sermon.title}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {sermon.series && <Badge tone="navy">{sermon.series.name}</Badge>}
          {sermon.speaker && <Badge tone="neutral">{sermon.speaker.name}</Badge>}
        </div>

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
