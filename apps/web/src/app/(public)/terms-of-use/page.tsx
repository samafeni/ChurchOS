import { Container, Card, CardBody } from '@/components/ui';
import { churchProfile } from '@/lib/church-profile';
import { church } from '@churchos/church-config';

export const metadata = { title: `Terms of Use — ${church.name}` };

export default function TermsOfUsePage() {
  return (
    <Container className="py-14 md:py-20">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-[40px] font-semibold leading-tight text-midnight md:text-[52px] uppercase tracking-[0.01em]">Terms of Use</h1>

        <Card className="mt-6 border-2 border-gold">
          <CardBody>
            <p className="text-[15px] font-medium text-ink">
              Draft — pending legal review, same as the Privacy Policy. Do not treat this as final until a
              solicitor has reviewed it.
            </p>
          </CardBody>
        </Card>

        <div className="mt-8 flex flex-col gap-6 text-ink-soft">
          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">Using this site</h2>
            <p className="mt-2">
              This website and member portal are provided by {churchProfile.name} for our congregation and the
              wider community. Please use it respectfully — content you submit (testimonies, comments, prayer
              requests) should be honest and appropriate for a church community.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">Content you submit</h2>
            <p className="mt-2">
              By submitting a testimony, comment, or feedback, you give us permission to review, moderate, and
              (where you haven&apos;t asked to remain anonymous) publish it on this site. We may edit submissions
              lightly for length or clarity.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">Giving</h2>
            <p className="mt-2">
              Donations made through this site or via Stewardship are handled by Stewardship&apos;s own terms for
              payment processing. Gift Aid declarations are recorded on the basis that the information you provide
              is accurate.
            </p>
          </section>

          <section>
            <h2 className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">Questions</h2>
            <p className="mt-2">
              If anything here is unclear, contact us at{' '}
              <a href={`mailto:${churchProfile.email}`} className="text-midnight underline">
                {churchProfile.email}
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </Container>
  );
}
