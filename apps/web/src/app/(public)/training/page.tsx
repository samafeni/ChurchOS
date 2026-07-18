import Link from 'next/link';
import { Card, CardBody, Container, buttonVariants } from '@/components/ui';

export const metadata = { title: 'Training — RCCG Carlisle Prayer Chapel' };

// Public marketing page only — course content and progress never appear
// here (spec §7.1: "never on portal until signed up + assigned"). Actual
// enrollment, lessons, and progress tracking are Member Portal / Training
// Platform work (Phases 10 and 12), not this page.
export default function TrainingPage() {
  return (
    <Container className="flex flex-col gap-8 py-12">
      <div>
        <h1 className="font-display text-3xl font-semibold text-ink">Training</h1>
        <p className="mt-2 max-w-prose text-ink-soft">
          Wherever you are in your walk with God, there&apos;s a next step here for you.
        </p>
      </div>

      <Card className="border-2 border-gold">
        <CardBody className="flex flex-col gap-3">
          <p className="font-display text-xl font-semibold text-ink">Foundation Class</p>
          <p className="text-ink-soft">
            The starting point for every new member — the essentials of faith, and how we do life together as a
            church family.
          </p>
          <Link href="/im-new" className={buttonVariants({ intent: 'accent', className: 'self-start' })}>
            Start Foundation Class
          </Link>
        </CardBody>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardBody className="flex flex-col gap-2">
            <p className="font-display text-lg font-semibold text-ink">Workers in Training</p>
            <p className="text-sm text-ink-soft">Want to volunteer on a ministry team? Foundation Class comes first.</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex flex-col gap-2">
            <p className="font-display text-lg font-semibold text-ink">Ministers in Training</p>
            <p className="text-sm text-ink-soft">By invitation only — speak to the pastor if you feel this is your calling.</p>
          </CardBody>
        </Card>
      </div>

      <div>
        <h2 className="font-display text-2xl font-semibold text-ink">Specialist Schools</h2>
        <p className="mt-1 text-ink-soft">Open enrollment — no prerequisites.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Card>
            <CardBody>
              <p className="font-display text-lg font-semibold text-ink">School of Prayer</p>
              <p className="mt-1 text-sm text-ink-soft">Deepen your prayer life and grow in spiritual discipline.</p>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <p className="font-display text-lg font-semibold text-ink">Rapha Nations Healing</p>
              <p className="mt-1 text-sm text-ink-soft">Understanding divine healing and walking in it.</p>
            </CardBody>
          </Card>
        </div>
      </div>

      <Card className="bg-navy-50">
        <CardBody className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink">Already a member? Sign in to see your courses and progress.</p>
          <Link href="/im-new" className={buttonVariants({ intent: 'secondary' })}>
            New here? Join first
          </Link>
        </CardBody>
      </Card>
    </Container>
  );
}
