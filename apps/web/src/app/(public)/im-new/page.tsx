import { PreferToChat } from '@/components/assistant/OpenChat';
import { ImNewForm } from '@/components/forms/ImNewForm';
import { PageHero, Accent, FormLayout } from '@/components/layout/PageHero';
import { VisitAside } from '@/components/layout/Asides';

export const metadata = { title: "I'm New — RCCG Carlisle Prayer Chapel" };

// ?visit=sunday is the in-church QR-code variant (spec §4.2) — same page,
// different field mix, so a first-time visitor scanning a noticeboard code
// gets a shorter, more relevant form than someone browsing the site cold.
export default function ImNewPage({ searchParams }: { searchParams: { visit?: string; ref?: string } }) {
  const isInChurch = searchParams.visit === 'sunday';

  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow={isInChurch ? 'WELCOME' : "I'M NEW HERE"}
        title={isInChurch ? <>Glad you&apos;re <Accent>here today.</Accent></> : <>We&apos;d love to <Accent>meet your family.</Accent></>}
        lede={isInChurch ? 'Register your family in two minutes and collect your welcome gift today.' : "Register your family in two minutes. We'll make your first Sunday easy, and there's a welcome gift waiting for you."}
        image={{ src: '/images/hero-lake.jpg', alt: 'The church family at a summer picnic in the Lake District', position: 'center 62%' }}
      />
      <FormLayout aside={<VisitAside />}>
        <PreferToChat what="answer your questions first" message="Hi, I'm thinking of visiting. What should I expect on a Sunday?" />
        <ImNewForm isInChurch={isInChurch} referralCode={searchParams.ref} />
      </FormLayout>
    </main>
  );
}
