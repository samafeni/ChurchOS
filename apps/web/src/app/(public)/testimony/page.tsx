import { Heart } from 'lucide-react';
import { Container, Card, CardBody, EmptyState } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';
import { TestimonyForm } from '@/components/forms/TestimonyForm';
import type { Testimony } from '@churchos/shared-types';

export const metadata = { title: 'Testimony — RCCG Carlisle Prayer Chapel' };

export default async function TestimonyPage() {
  // "6 if available, 3 if less — auto-adjusts" (§6.9) — just ask for 6 and
  // let however many come back render; no separate "less than 3" branch
  // needed since the grid handles any count gracefully.
  const testimonies = await serverFetch<Testimony[]>('/testimonies?limit=6', []);

  return (
    <Container className="flex flex-col gap-10 py-12">
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Testimony</h1>
        <p className="mt-2 text-ink-soft">Stories of answered prayer and changed lives.</p>
      </div>

      <section>
        {testimonies.length === 0 ? (
          <EmptyState icon={<Heart className="h-8 w-8 text-ink-faint" />} title="No testimonies yet" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {testimonies.map((testimony) => (
              <Card key={testimony.id}>
                <CardBody>
                  <p className="text-ink-soft">&ldquo;{testimony.content}&rdquo;</p>
                  <p className="mt-3 text-sm font-medium text-ink">— {testimony.displayName}</p>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 font-display text-xl font-semibold text-ink">Share Yours</h2>
        <div className="mx-auto max-w-lg">
          <TestimonyForm />
        </div>
      </section>
    </Container>
  );
}
