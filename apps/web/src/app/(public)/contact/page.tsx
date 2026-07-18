import { ContactForm } from '@/components/forms/ContactForm';
import { BookAppointmentForm } from '@/components/forms/BookAppointmentForm';
import { Container } from '@/components/ui';
import { churchProfile } from '@/lib/church-profile';

export const metadata = { title: 'Contact — RCCG Carlisle Prayer Chapel' };

export default function ContactPage() {
  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(churchProfile.address)}&output=embed`;

  return (
    <Container className="flex flex-col gap-12 py-12">
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Contact</h1>
        <p className="mt-2 text-ink-soft">Whatever it&apos;s about, it reaches the Pastor directly.</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="mb-4 font-display text-xl font-semibold text-ink">Send a Message</h2>
          <ContactForm />
        </div>

        <div className="flex flex-col gap-6">
          <div className="overflow-hidden rounded-lg border border-ink/10">
            <iframe
              src={mapSrc}
              className="h-64 w-full"
              title="Church location"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <a href={churchProfile.whatsappCommunityLink} target="_blank" rel="noopener noreferrer" className="font-medium text-green-700 hover:underline">
              WhatsApp
            </a>
            <span className="text-ink-soft">{churchProfile.socialHandle} — {churchProfile.socialPlatforms.join(' · ')}</span>
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-4 font-display text-xl font-semibold text-ink">Book an Appointment</h2>
        <div className="max-w-lg">
          <BookAppointmentForm />
        </div>
      </div>
    </Container>
  );
}
