import { Container, Card, CardBody, Avatar } from '@/components/ui';

export const metadata = { title: 'About — RCCG Carlisle Prayer Chapel' };

export default function AboutPage() {
  return (
    <Container className="flex flex-col gap-12 py-12">
      <section>
        <h1 className="font-display text-3xl font-semibold text-ink">Our Story</h1>
        <p className="mt-4 max-w-prose text-ink-soft">
          RCCG Carlisle Prayer Chapel was founded on 18th June 2023 — a mustard seed planted as a house of prayer
          for all people.
        </p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-ink">RCCG Mission &amp; Vision</h2>
        {/* The six official RCCG mission/vision points are a specific,
            verbatim denominational document — not something to invent here.
            Replace this placeholder with the real wording from RCCG's own
            materials before this page goes live. */}
        <div className="mt-4 rounded-md border border-dashed border-ink/15 px-4 py-3 text-sm text-ink-soft">
          Add RCCG&apos;s six official mission and vision points here, in their exact published wording.
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-ink">Our Local Vision</h2>
        <p className="mt-4 max-w-prose text-ink-soft">
          To fulfil the RCCG vision here in Carlisle — a house of prayer for all nations, raising leaders for
          ministry and the marketplace.
        </p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-ink">Our Pastors</h2>
        <Card className="mt-4">
          <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Avatar firstName="Samuel" lastName="Afeni" size="lg" />
            <div>
              <p className="font-display text-lg font-semibold text-ink">Pastor Samuel &amp; Christabel Afeni</p>
              <p className="mt-1 text-sm text-ink-soft">
                Two decades in ministry together. Blessed with three children — Sampraise, Sampeace, and
                Samprecious.
              </p>
            </div>
          </CardBody>
        </Card>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-ink">The RCCG Network</h2>
        <p className="mt-4 max-w-prose text-ink-soft">
          The Redeemed Christian Church of God is a global family present in 196+ countries, under the leadership
          of the General Overseer, Pastor E.A. Adeboye.
        </p>
      </section>
    </Container>
  );
}
