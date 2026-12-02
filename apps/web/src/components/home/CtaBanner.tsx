import Link from 'next/link';
import { Container } from '@/components/ui';

export function CtaBanner() {
  return (
    <section className="bg-navy">
      <Container className="flex flex-col items-center gap-4 py-14 text-center">
        <h2 className="font-display text-2xl font-semibold text-white sm:text-3xl uppercase tracking-[0.01em]">
          New here? We&apos;d love to meet you.
        </h2>
        {/* Bespoke, not `accent` — the outlined gold-on-white variant reads
            fine on white but disappears on this navy background, so this
            CTA gets its own white-filled treatment instead of forcing a
            mismatched variant. */}
        <Link
          href="/im-new"
          className="inline-flex h-12 items-center justify-center rounded-md bg-white px-6 text-[18px] font-medium text-navy-700 transition-colors hover:bg-gold-50"
        >
          I&apos;m New
        </Link>
      </Container>
    </section>
  );
}
