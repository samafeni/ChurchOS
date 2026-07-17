import { notFound } from 'next/navigation';
import { Heart, Calendar, HandHeart, Users, AlertTriangle } from 'lucide-react';
import {
  Button,
  Badge,
  PastoralStatusBadge,
  Card,
  CardHeader,
  CardBody,
  Input,
  Textarea,
  Select,
  Avatar,
  Container,
  StatCard,
  EmptyState,
  Spinner,
} from '@/components/ui';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';

// Internal reference only — never shipped to the public site. Phase 7
// deliverable is the component library itself; this page just proves it
// out visually before anything downstream builds on top of it.
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  const swatches = [
    { name: 'Navy', classes: ['bg-navy-50', 'bg-navy-100', 'bg-navy-400', 'bg-navy-600', 'bg-navy-700', 'bg-navy-900'] },
    { name: 'Green', classes: ['bg-green-50', 'bg-green-100', 'bg-green-600', 'bg-green-700'] },
    { name: 'Red', classes: ['bg-red-50', 'bg-red-100', 'bg-red-600', 'bg-red-700'] },
    { name: 'Gold', classes: ['bg-gold-50', 'bg-gold-100', 'bg-gold-600', 'bg-gold-700'] },
  ];

  return (
    <div className="pb-24">
      <Header
        links={[
          { href: '/', label: 'Home' },
          { href: '/design-system', label: 'Design System' },
        ]}
        action={<Button size="sm">Give</Button>}
      />

      <Container className="flex flex-col gap-12 py-10">
        <section>
          <h1 className="font-display text-3xl font-semibold text-ink">ChurchOS Design System</h1>
          <p className="mt-2 max-w-prose text-ink-soft">
            Phase 7 reference — tokens and primitives every later phase composes from. Not a real page.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">Colour</h2>
          <div className="mt-4 grid grid-cols-2 gap-6 sm:grid-cols-4">
            {swatches.map((group) => (
              <div key={group.name}>
                <p className="mb-2 text-sm font-medium text-ink-soft">{group.name}</p>
                <div className="flex overflow-hidden rounded-md">
                  {group.classes.map((c) => (
                    <div key={c} className={`h-10 flex-1 ${c}`} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">Typography</h2>
          <div className="mt-4 flex flex-col gap-3">
            <p className="font-display text-4xl font-semibold italic text-ink">Fraunces — display, italic</p>
            <p className="font-display text-2xl font-semibold text-ink">Fraunces — section headings</p>
            <p className="text-base text-ink">
              Public Sans — body copy. Set for legibility across the congregation&apos;s full age range, not for
              personality.
            </p>
            <p className="text-sm text-ink-soft">Public Sans — secondary/muted text</p>
          </div>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">Buttons</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button intent="primary">Primary</Button>
            <Button intent="accent">Accent (Gold CTA)</Button>
            <Button intent="secondary">Secondary</Button>
            <Button intent="danger">Danger</Button>
            <Button intent="ghost">Ghost</Button>
            <Button intent="primary" size="sm">
              Small
            </Button>
            <Button intent="primary" size="lg">
              Large
            </Button>
            <Button intent="primary" disabled>
              Disabled
            </Button>
          </div>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">Badges &amp; pastoral status</h2>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Badge tone="navy">Navy</Badge>
            <Badge tone="green">Green</Badge>
            <Badge tone="gold">Gold</Badge>
            <Badge tone="red">Red</Badge>
            <PastoralStatusBadge status="ENGAGED" />
            <PastoralStatusBadge status="NEW" />
            <PastoralStatusBadge status="NEEDS_ATTENTION" />
            <PastoralStatusBadge status="AT_RISK" />
          </div>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">Avatars</h2>
          <div className="mt-4 flex items-center gap-3">
            <Avatar firstName="Samuel" lastName="Afeni" size="sm" />
            <Avatar firstName="Christabel" lastName="Afeni" size="md" />
            <Avatar firstName="Kingdom" lastName="Builder" size="lg" />
          </div>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">Admin dashboard row (StatCard)</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard label="Total Members" value={214} icon={<Users className="h-5 w-5" />} />
            <StatCard label="New This Month" value={12} icon={<Calendar className="h-5 w-5" />} tone="green" />
            <StatCard label="Pending Prayer" value={5} icon={<HandHeart className="h-5 w-5" />} tone="gold" />
            <StatCard label="Urgent Flags" value={1} icon={<AlertTriangle className="h-5 w-5" />} tone="red" />
          </div>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">Cards &amp; forms</h2>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <p className="font-medium text-ink">Prayer Request</p>
              </CardHeader>
              <CardBody className="flex flex-col gap-4">
                <Input label="Full name" placeholder="Jane Doe" />
                <Select
                  label="Category"
                  options={[
                    { value: 'healing', label: 'Healing' },
                    { value: 'family', label: 'Family' },
                    { value: 'finances', label: 'Finances' },
                  ]}
                />
                <Textarea label="Request" placeholder="Share as much or as little as you'd like..." />
                <Input label="Email" type="email" error="Enter a valid email address" defaultValue="not-an-email" />
                <Button intent="accent">Submit request</Button>
              </CardBody>
            </Card>

            <div className="flex flex-col gap-6">
              <EmptyState
                icon={<Heart className="h-8 w-8 text-ink-faint" />}
                title="No testimonies yet"
                description="Approved testimonies will appear here once submitted."
                action={<Button size="sm">Share a testimony</Button>}
              />
              <Card className="flex items-center gap-3 p-4">
                <Spinner />
                <span className="text-sm text-ink-soft">Loading sermons…</span>
              </Card>
            </div>
          </div>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-ink">Bottom nav (mobile only — resize to check)</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Fixed to the viewport bottom below the <code>md</code> breakpoint — this is the real component, not a
            screenshot.
          </p>
        </section>
      </Container>

      <BottomNav
        items={[
          { href: '/design-system', label: 'Home', icon: <Users className="h-5 w-5" /> },
          { href: '/design-system/sermons', label: 'Sermons', icon: <Heart className="h-5 w-5" /> },
          { href: '/design-system/prayer', label: 'Prayer', icon: <HandHeart className="h-5 w-5" /> },
          { href: '/design-system/events', label: 'Events', icon: <Calendar className="h-5 w-5" /> },
        ]}
      />
    </div>
  );
}
