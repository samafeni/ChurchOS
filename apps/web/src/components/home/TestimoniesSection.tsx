import { Heart } from 'lucide-react';
import { Container, Card, CardBody, EmptyState } from '@/components/ui';
import { serverFetch } from '@/lib/server-api';
import type { Testimony } from '@churchos/shared-types';

export async function TestimoniesSection() {
  // Homepage shows "2-3 featured" (§6.2) — the full Testimony page (Phase 9)
  // requests up to 6, per §6.9's auto-adjusting rule.
  const testimonies = await serverFetch<Testimony[]>('/testimonies?limit=3', []);

  return (
    <Container className="py-12">
      <h2 className="mb-4 font-display text-2xl font-semibold text-ink uppercase tracking-[0.01em]">Testimonies</h2>
      {testimonies.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-8 w-8 text-ink-faint" />}
          title="No testimonies yet"
          description="Answered prayers and changed lives will be shared here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {testimonies.map((testimony) => (
            <Card key={testimony.id}>
              <CardBody>
                <p className="text-ink-soft">&ldquo;{testimony.content}&rdquo;</p>
                <p className="mt-3 text-[15px] font-medium text-ink">— {testimony.displayName}</p>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </Container>
  );
}
