import { FeedbackForm } from '@/components/forms/FeedbackForm';
import { PageHero, Accent, FormLayout } from '@/components/layout/PageHero';
import { AsideList } from '@/components/layout/Asides';

export const metadata = { title: 'Feedback — RCCG Carlisle Prayer Chapel' };

export default function FeedbackPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="FEEDBACK"
        title={<>Help us <Accent>serve you better.</Accent></>}
        image={{ src: '/images/congregation-together.jpg', alt: 'Members of many nations sitting together at a Sunday service', position: 'center 30%' }}
        lede="Tell us what's working, what isn't, and what you'd love to see."
      />
      <FormLayout
        aside={
          <AsideList
            title="Your feedback"
            items={[
              ['Read by the pastors', 'Every message goes straight to the pastoral team.'],
              ['Anonymous if you like', 'Tick "Send anonymously" and we won’t know who sent it.'],
              ['Want a reply?', 'Leave your email and we’ll get back to you.'],
            ]}
          />
        }
      >
        <FeedbackForm />
      </FormLayout>
    </main>
  );
}
