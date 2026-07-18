import { Container } from '@/components/ui';
import { ImNewForm } from '@/components/forms/ImNewForm';

export const metadata = { title: "I'm New — RCCG Carlisle Prayer Chapel" };

// ?visit=sunday is the in-church QR-code variant (spec §4.2) — same page,
// different field mix, so a first-time visitor scanning a noticeboard code
// gets a shorter, more relevant form than someone browsing the site cold.
export default function ImNewPage({ searchParams }: { searchParams: { visit?: string; ref?: string } }) {
  const isInChurch = searchParams.visit === 'sunday';

  return (
    <Container className="py-12">
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-3xl font-semibold text-ink">
          {isInChurch ? "Welcome — glad you're here today!" : "We'd love to meet you"}
        </h1>
        <p className="mt-3 text-ink-soft">
          {isInChurch
            ? "Just a few details and we'll be in touch."
            : "Tell us a bit about yourself and we'll help you plan your visit."}
        </p>
        <div className="mt-8">
          <ImNewForm isInChurch={isInChurch} referralCode={searchParams.ref} />
        </div>
      </div>
    </Container>
  );
}
