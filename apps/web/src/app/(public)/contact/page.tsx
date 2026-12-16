import { ChatNowButton, PreferToChat } from '@/components/assistant/OpenChat';
import { BookAppointmentForm } from '@/components/forms/BookAppointmentForm';
import { PageHero, Accent, SectionTitle } from '@/components/layout/PageHero';
import { churchProfile } from '@/lib/church-profile';
import { SocialRow, BrandIcon } from '@/components/layout/SocialIcons';
import { church } from '@churchos/church-config';
import { site } from '@/churches';

export const metadata = { title: `Contact — ${church.name}` };

export default function ContactPage() {
  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(churchProfile.address)}&output=embed`;

  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="CONTACT"
        title={<>We&apos;re here <Accent>for you.</Accent></>}
        image={site.heroes.contact}
        lede="Chat with us any time, or email the church office. Whatever it's about, the right person will get back to you."
      />

      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 md:py-14 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-16">
        <div className="flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-[0_30px_60px_-40px_rgb(var(--midnight-rgb)/.35)] md:p-10">
          <p className="font-display text-[28px] font-semibold uppercase tracking-[0.01em] text-midnight">Ask us anything</p>
          <p className="text-[18px] leading-relaxed text-[#3E4456]">
            Our assistant answers straight away, day or night: service times, directions, events, giving, booking time with the pastor or a prayer request. Anything it can&apos;t help with goes to the church office, and a person will reply.
          </p>
          <div>
            <ChatNowButton />
          </div>
          <div className="border-t border-ivory-line pt-5 text-[16px] text-[#3E4456]">
            <p className="font-semibold text-midnight">Rather write to us?</p>
            <p className="mt-1">
              Email <a href={`mailto:${churchProfile.email}`} className="font-medium text-midnight underline">{churchProfile.email}</a> and the church office will get back to you, usually within one working day.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="overflow-hidden rounded-2xl border border-ivory-line">
            <iframe src={mapSrc} className="h-72 w-full" title="Church location" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
          <div className="grid gap-px overflow-hidden rounded-2xl border border-ivory-line bg-ivory-line sm:grid-cols-2">
            <div className="bg-white p-6">
              <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">VISIT</p>
              <p className="mt-3 text-midnight">{site.contactAddress[0]}<br />{site.contactAddress[1]}</p>
              <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block border-b border-brass pb-0.5 text-[15px] font-medium text-midnight">Get directions</a>
            </div>
            <div className="bg-white p-6">
              <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">CONNECT</p>
              <a href={`mailto:${churchProfile.email}`} className="mt-3 block text-midnight underline">{churchProfile.email}</a>
              {churchProfile.whatsappCommunityLink ? (
                <a href={churchProfile.whatsappCommunityLink} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center gap-2 font-medium text-forest"><BrandIcon brand="whatsapp" className="h-4 w-4 text-[#25D366]" />Join our WhatsApp community</a>
              ) : null}
              <SocialRow tone="light" className="mt-4" />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-ivory-line">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 md:py-14 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-16">
          <div>
            <SectionTitle eyebrow="PASTORAL CARE" title={<>Book time <span className="font-accent italic font-normal normal-case tracking-normal text-brass-dark">with the pastor.</span></>} />
            <p className="mt-6 max-w-md text-[19px] leading-relaxed text-[#3E4456]">For counselling, prayer, dedications, marriage preparation or a simple conversation, choose a time that suits you.</p>
          </div>
          <div className="[&>div]:rounded-2xl [&>div]:shadow-[0_30px_60px_-40px_rgb(var(--midnight-rgb)/.35)] [&_form]:gap-5 md:[&>div>div]:p-10">
            <PreferToChat what={`find a time with ${church.pastors.familiar}`} message={`I'd like to book a time with ${church.pastors.familiar}.`} />
            <BookAppointmentForm />
          </div>
        </div>
      </section>
    </main>
  );
}
