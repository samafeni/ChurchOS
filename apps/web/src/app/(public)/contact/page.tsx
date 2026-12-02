import { ContactForm } from '@/components/forms/ContactForm';
import { BookAppointmentForm } from '@/components/forms/BookAppointmentForm';
import { PageHero, Accent, SectionTitle } from '@/components/layout/PageHero';
import { churchProfile } from '@/lib/church-profile';

export const metadata = { title: 'Contact — RCCG Carlisle Prayer Chapel' };

export default function ContactPage() {
  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(churchProfile.address)}&output=embed`;

  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="CONTACT"
        title={<>We&apos;re here <Accent>for you.</Accent></>}
        lede="Whatever it's about, your message reaches the pastor directly."
      />

      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-16">
        <div className="[&>div]:rounded-3xl [&>div]:shadow-[0_30px_60px_-40px_rgba(14,30,69,.35)] [&_form]:gap-5 md:[&>div>div]:p-10">
          <p className="mb-5 font-display text-[28px] font-light text-midnight">Send a message</p>
          <ContactForm />
        </div>

        <div className="flex flex-col gap-6">
          <div className="overflow-hidden rounded-3xl border border-ivory-line">
            <iframe src={mapSrc} className="h-72 w-full" title="Church location" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
          <div className="grid gap-px overflow-hidden rounded-3xl border border-ivory-line bg-ivory-line sm:grid-cols-2">
            <div className="bg-white p-6">
              <p className="text-xs font-semibold tracking-[0.22em] text-forest">VISIT</p>
              <p className="mt-3 text-midnight">Botcherby Community Centre<br />Victoria Road, Carlisle CA1 2UE</p>
              <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block border-b border-brass pb-0.5 text-sm font-medium text-midnight">Get directions</a>
            </div>
            <div className="bg-white p-6">
              <p className="text-xs font-semibold tracking-[0.22em] text-forest">CONNECT</p>
              <a href={`mailto:${churchProfile.email}`} className="mt-3 block text-midnight underline">{churchProfile.email}</a>
              <a href={churchProfile.whatsappCommunityLink} target="_blank" rel="noopener noreferrer" className="mt-2 block font-medium text-forest">Join our WhatsApp community</a>
              <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {churchProfile.socials.map((s) => (
                  <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="text-[#5A5F6E] hover:text-midnight">{s.label}</a>
                ))}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-ivory-line">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-16">
          <div>
            <SectionTitle eyebrow="PASTORAL CARE" title={<>Book time <span className="italic text-brass-dark">with the pastor.</span></>} />
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-[#5A5F6E]">For counselling, prayer, dedications, marriage preparation or a simple conversation, choose a time that suits you.</p>
          </div>
          <div className="[&>div]:rounded-3xl [&>div]:shadow-[0_30px_60px_-40px_rgba(14,30,69,.35)] [&_form]:gap-5 md:[&>div>div]:p-10">
            <BookAppointmentForm />
          </div>
        </div>
      </section>
    </main>
  );
}
