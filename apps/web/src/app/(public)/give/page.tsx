import { Container } from '@/components/ui';
import { GiveFlow, type SpecialProjectSummary } from '@/components/giving/GiveFlow';
import { serverFetch } from '@/lib/server-api';

export const metadata = { title: 'Give — RCCG Carlisle Prayer Chapel' };

export default async function GivePage() {
  const specialProjects = await serverFetch<SpecialProjectSummary[]>('/giving/special-projects', []);

  return (
    <Container className="py-12">
      <div className="mx-auto max-w-xl">
        <h1 className="font-display text-3xl font-semibold text-ink">Give</h1>
        <p className="mt-2 text-ink-soft">Thank you for sowing into what God is doing here.</p>
        <div className="mt-8">
          <GiveFlow specialProjects={specialProjects} />
        </div>
      </div>
    </Container>
  );
}
