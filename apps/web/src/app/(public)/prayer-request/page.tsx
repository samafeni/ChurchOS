import { PreferToChat } from '@/components/assistant/OpenChat';
import { PrayerRequestForm } from '@/components/forms/PrayerRequestForm';
import { PageHero, Accent, FormLayout } from '@/components/layout/PageHero';
import { AsideList } from '@/components/layout/Asides';

export const metadata = { title: 'Prayer Request — RCCG Carlisle Prayer Chapel' };

export default function PrayerRequestPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="PRAYER"
        title={<>You don&apos;t have to <Accent>carry it alone.</Accent></>}
        image={{ src: '/images/prayer-ministry.jpg', alt: 'A minister praying over a member at a Sunday service', position: 'center 30%' }}
        lede="Whatever you are facing, our pastors and prayer team will stand with you in prayer."
      />
      <FormLayout
        aside={
          <AsideList
            title="What happens next"
            items={[
              ['Received with care', 'Your request goes to our pastoral team, not a public list.'],
              ['Prayed over', 'Our intercessors pray over every request, including at our nightly prayer call.'],
              ['Followed up', 'If you would like a call or a visit, just say so and a pastor will reach out.'],
            ]}
          />
        }
      >
        <PreferToChat what="pray with you" message="I'd like prayer, please." />
        <PrayerRequestForm />
      </FormLayout>
    </main>
  );
}
