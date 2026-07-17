import { Hero } from '@/components/home/Hero';
import { ServiceTimesSection } from '@/components/home/ServiceTimesSection';
import { WatchSection } from '@/components/home/WatchSection';
import { WelcomeMessage } from '@/components/home/WelcomeMessage';
import { UpcomingEventsSection } from '@/components/home/UpcomingEventsSection';
import { TestimoniesSection } from '@/components/home/TestimoniesSection';
import { CtaBanner } from '@/components/home/CtaBanner';

// Section order matches spec §6.2 exactly: Hero, Service Times, Live/Sermon,
// Welcome Message, Upcoming Events, Testimonies, CTA Banner. Footer is
// shared chrome from (public)/layout.tsx, not part of this page.
export default function HomePage() {
  return (
    <main>
      <Hero />
      <ServiceTimesSection />
      <WatchSection />
      <WelcomeMessage />
      <UpcomingEventsSection />
      <TestimoniesSection />
      <CtaBanner />
    </main>
  );
}
