import { FeedbackForm } from '@/components/forms/FeedbackForm';
import { PageHero, Accent, FormLayout } from '@/components/layout/PageHero';
import { AsideList } from '@/components/layout/Asides';
import { church } from '@churchos/church-config';

export const metadata = { title: `Feedback — ${church.name}` };

export default function FeedbackPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="FEEDBACK"
        title={<>Help us <Accent>serve you better.</Accent></>}
        image={{ src: '/images/baptism.jpg', alt: 'Members of the church family together', position: 'center 25%' }}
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
