import { TestimonyForm } from '@/components/forms/TestimonyForm';
import { PageHero, Accent, FormLayout } from '@/components/layout/PageHero';
import { AsideList } from '@/components/layout/Asides';
import { serverFetch } from '@/lib/server-api';
import type { Testimony } from '@churchos/shared-types';

export const metadata = { title: 'Testimony — RCCG Carlisle Prayer Chapel' };

export default async function TestimonyPage() {
  // "6 if available, 3 if less — auto-adjusts" (§6.9).
  const testimonies = await serverFetch<Testimony[]>('/testimonies?limit=6', []);

  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="TESTIMONY"
        title={<>Stories of <Accent>God&apos;s faithfulness.</Accent></>}
        image={{ src: '/images/baptism.jpg', alt: 'A newly baptised member with friends from the church', position: 'center 25%' }}
        lede="Answered prayer and changed lives, shared by our church family."
      />

      {testimonies.length > 0 && (
        <section className="mx-auto grid max-w-7xl gap-5 px-5 pt-14 md:grid-cols-2 md:px-8 md:pt-20 lg:grid-cols-3">
          {testimonies.map((t) => (
            <figure key={t.id} className="flex flex-col justify-between rounded-2xl border border-ivory-line bg-white p-8">
              <blockquote className="font-display text-xl font-medium leading-relaxed text-midnight">&ldquo;{t.content}&rdquo;</blockquote>
              <figcaption className="mt-6 text-[15px] font-semibold tracking-wide text-brass-dark">{t.displayName}</figcaption>
            </figure>
          ))}
        </section>
      )}

      <FormLayout
        aside={
          <AsideList
            title="Share yours"
            items={[
              ['Tell it simply', 'A few sentences about what God has done is enough.'],
              ['Reviewed first', 'A pastor reads every testimony before anything is shared.'],
              ['Your choice', 'You decide how your name appears, or share anonymously.'],
            ]}
          />
        }
      >
        <TestimonyForm />
      </FormLayout>
    </main>
  );
}
