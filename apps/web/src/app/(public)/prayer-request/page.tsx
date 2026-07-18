import { Container } from '@/components/ui';
import { PrayerRequestForm } from '@/components/forms/PrayerRequestForm';

export const metadata = { title: 'Prayer Request — RCCG Carlisle Prayer Chapel' };

export default function PrayerRequestPage() {
  return (
    <Container className="py-12">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-3xl font-semibold text-ink">Prayer Request</h1>
        <p className="mt-2 text-ink-soft">Whatever you&apos;re carrying, you don&apos;t have to carry it alone.</p>
        <div className="mt-8">
          <PrayerRequestForm />
        </div>
      </div>
    </Container>
  );
}
