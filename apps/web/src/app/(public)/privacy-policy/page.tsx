import { Container, Card, CardBody } from '@/components/ui';
import { churchProfile } from '@/lib/church-profile';

export const metadata = { title: 'Privacy Policy — RCCG Carlisle Prayer Chapel' };

// Describes what the system actually does (spec §14.2), not generic
// boilerplate — but this is still a draft, not a substitute for a
// solicitor/DPO sign-off before real launch. Said plainly below, not
// buried, since publishing this as-is without that review would be a real
// GDPR compliance risk for a charity handling Gift Aid and financial data.
export default function PrivacyPolicyPage() {
  return (
    <Container className="py-14 md:py-20">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-[40px] font-semibold leading-tight text-midnight md:text-[52px] uppercase tracking-[0.01em]">Privacy Policy</h1>

        <Card className="mt-6 border-2 border-gold">
          <CardBody>
            <p className="text-[15px] font-medium text-ink">
              Draft — pending legal review. This page accurately describes how ChurchOS is built to handle data,
              but has not yet been reviewed by a solicitor or data protection professional. Do not treat it as
              final until it has been.
            </p>
          </CardBody>
        </Card>

        <div className="mt-8 flex flex-col gap-6 text-ink-soft">
          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">Who we are</h2>
            <p className="mt-2">
              {churchProfile.name} (Charity No. {churchProfile.charityNumber}) is the data controller for
              information collected through this website and member portal. Contact us at{' '}
              <a href={`mailto:${churchProfile.email}`} className="text-midnight underline">
                {churchProfile.email}
              </a>
              .
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">What we collect</h2>
            <p className="mt-2">
              Name, contact details, and information you choose to share through forms on this site — prayer
              requests, testimonies, visitor and membership forms, giving and Gift Aid declarations, and event
              RSVPs. For children under 18, we record parental consent where required before creating portal
              access.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">How anonymity works</h2>
            <p className="mt-2">
              Where you choose to share a prayer request, testimony, or feedback anonymously, that choice is
              enforced by the system itself — your identity is never shown, even to church administrators, and
              there is no override.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">How long we keep it</h2>
            <p className="mt-2">
              Gift Aid and financial records are kept for 7 years, in line with HMRC requirements. Other records
              are kept only as long as needed for the purpose you provided them for.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">Your rights</h2>
            <p className="mt-2">
              You can ask us to erase your record (we anonymise it rather than deleting history outright, so
              church records stay consistent) or to export a copy of your data. Get in touch using the details
              above.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">Emails and unsubscribing</h2>
            <p className="mt-2">
              You can unsubscribe from non-essential emails at any time from your portal settings. Essential
              communications (such as safeguarding or account-security notices) will still be sent.
            </p>
          </section>
        </div>
      </div>
    </Container>
  );
}
