import Image from 'next/image';
import { PageHero, Accent, SectionTitle, FormLayout } from '@/components/layout/PageHero';
import { AsideList } from '@/components/layout/Asides';
import { VolunteerForm } from '@/components/forms/VolunteerForm';
import { churchProfile } from '@/lib/church-profile';
import { BrandIcon } from '@/components/layout/SocialIcons';

export const metadata = {
  title: 'Clean Carlisle — RCCG Carlisle Prayer Chapel',
  description: 'Join our community clean-ups around Carlisle. Volunteers of every age and background welcome.',
};

const PHOTOS = [
  { src: '/images/clean-group.jpg', alt: 'Clean Carlisle volunteers of all ages gathered before a clean-up', className: 'md:col-span-2 md:row-span-2 h-72 md:h-full', pos: 'center 55%' },
  { src: '/images/clean-youth.jpg', alt: 'Young volunteers litter-picking along a lane', className: 'h-72', pos: 'center 40%' },
  { src: '/images/clean-busstop.jpg', alt: 'Volunteers clearing litter at a bus stop', className: 'h-72', pos: 'center 45%' },
];

export default function CleanCarlislePage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="COMMUNITY SERVICE"
        title={
          <>
            Clean Carlisle. <Accent>Love your streets.</Accent>
          </>
        }
        lede="Our church family heads out in hi-vis to clear litter from the streets, lanes and bus stops around us. It's our way of serving the city we love, and everyone is welcome to join in."
        image={{ src: '/images/clean-street.jpg', alt: 'Clean Carlisle volunteers walking down a residential street with litter bags', position: 'center 55%' }}
      >
        <a href="#volunteer" className="btn-glow bg-brass px-7 py-4 text-[17px] font-semibold text-midnight hover:bg-brass-light">
          Volunteer with us
        </a>
      </PageHero>

      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
        <div className="grid items-end gap-8 md:grid-cols-2">
          <SectionTitle eyebrow="WHY WE DO IT" title={<>Faith you can <span className="font-accent italic font-normal normal-case tracking-normal text-brass-dark">see on the street.</span></>} />
          <p className="text-[19px] leading-relaxed text-[#3E4456]">
            A cleaner street is a small, practical act of love for our neighbours. Clean-ups are a chance to meet people, care for Carlisle and show that
            church is more than Sunday morning.
          </p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3 md:grid-rows-2 md:[grid-template-rows:288px_288px]">
          {PHOTOS.map((p) => (
            <div key={p.src} className={`relative overflow-hidden rounded-2xl ${p.className}`}>
              <Image src={p.src} alt={p.alt} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" style={{ objectPosition: p.pos }} />
            </div>
          ))}
        </div>
      </section>

      <section className="bg-forest text-ivory">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-3 md:px-8 md:py-20">
          {[
            ['Everyone is welcome', "You don't need to belong to the church. Neighbours, friends, families and groups are all welcome to come along."],
            ['Kit provided', 'We bring gloves, litter pickers, bin bags and hi-vis vests. Just wear comfortable shoes and clothes for the weather.'],
            ['Families together', 'Children and young people are very welcome when they come with a parent or guardian who is volunteering too.'],
          ].map(([t, b]) => (
            <div key={t}>
              <div className="h-px w-12 bg-brass" />
              <p className="mt-6 font-display text-[26px] font-semibold uppercase tracking-[0.01em]">{t}</p>
              <p className="mt-3 text-ivory/75">{b}</p>
            </div>
          ))}
        </div>
      </section>

      <div id="volunteer" className="scroll-mt-6">
        <FormLayout
          aside={
            <div className="flex flex-col gap-8">
              <SectionTitle eyebrow="VOLUNTEER" title={<>Join the <span className="font-accent italic font-normal normal-case tracking-normal text-brass-dark">next clean-up.</span></>} />
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                <Image src="/images/clean-trio.jpg" alt="Three smiling volunteers ready for a clean-up outside Botcherby Community Centre" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
              </div>
              <AsideList
                title="How it works"
                items={[
                  ['Sign up', 'Leave your details and we will add you to the volunteer list.'],
                  ['When and where', 'Every 3rd Saturday of the month, 2pm to 4pm. We meet at Botcherby Community Centre, Victoria Road, CA1 2UE.'],
                  ['Turn up and help', 'We meet, hand out the kit and head out together.'],
                ]}
              />
              <a href={churchProfile.whatsappCommunityLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 self-start border-b border-brass pb-0.5 font-medium text-midnight">
                <BrandIcon brand="whatsapp" className="h-4 w-4 text-[#25D366]" />
                Or join our WhatsApp community for updates
              </a>
            </div>
          }
        >
          <VolunteerForm />
        </FormLayout>
      </div>
    </main>
  );
}
