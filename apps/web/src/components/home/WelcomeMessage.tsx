import { Avatar, Container, Card, CardBody } from '@/components/ui';

// Deliberately not writing words in Pastor Samuel's voice — this is a content
// slot, not a place to invent a quote attributed to a real person. Whoever
// fills this in (Settings → Church Profile, once that admin screen exists)
// replaces the placeholder paragraph with the pastor's actual message.
export function WelcomeMessage() {
  return (
    <Container className="py-12">
      <h2 className="mb-4 font-display text-2xl font-semibold text-ink uppercase tracking-[0.01em]">A Word From Our Pastor</h2>
      <Card>
        <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <Avatar firstName="Samuel" lastName="Afeni" size="lg" />
          <div className="rounded-md border border-dashed border-ink/15 px-4 py-3 text-ink-soft">
            <p className="text-[15px]">
              Pastor Samuel and Christabel Afeni&apos;s welcome message goes here — added from the admin Church
              Profile settings, not hardcoded in the page.
            </p>
          </div>
        </CardBody>
      </Card>
    </Container>
  );
}
