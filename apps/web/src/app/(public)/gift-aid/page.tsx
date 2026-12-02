import { GiftAidForm } from '@/components/forms/GiftAidForm';
import { PageHero, Accent, FormLayout } from '@/components/layout/PageHero';
import { AsideList } from '@/components/layout/Asides';

export const metadata = { title: 'Gift Aid — RCCG Carlisle Prayer Chapel' };

export default function GiftAidPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="GIFT AID"
        title={<>Make your gift <Accent>go further.</Accent></>}
        image={{ src: '/images/outing.jpg', alt: 'Church members on a summer outing', position: 'center 40%' }}
        lede="If you're a UK taxpayer, this lets us claim an extra 25p for every £1 you've given, at no cost to you."
      />
      <FormLayout
        aside={
          <AsideList
            title="Good to know"
            items={[
              ['One declaration', 'It can cover gifts from the past four years as well as everything you give in future.'],
              ['No cost to you', 'HMRC adds the 25% from the tax you have already paid.'],
              ['Change anytime', 'Let us know if you stop paying enough UK tax or move house.'],
            ]}
          />
        }
      >
        <GiftAidForm />
      </FormLayout>
    </main>
  );
}
