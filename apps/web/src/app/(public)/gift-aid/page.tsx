import { Container } from '@/components/ui';
import { GiftAidForm } from '@/components/forms/GiftAidForm';

export const metadata = { title: 'Gift Aid — RCCG Carlisle Prayer Chapel' };

export default function GiftAidPage() {
  return (
    <Container className="py-12">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-3xl font-semibold text-ink">Gift Aid Declaration</h1>
        <p className="mt-2 text-ink-soft">
          If you&apos;re a UK taxpayer, this lets us claim an extra 25p for every £1 you&apos;ve given — at no cost
          to you.
        </p>
        <div className="mt-8">
          <GiftAidForm />
        </div>
      </div>
    </Container>
  );
}
