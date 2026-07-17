import Link from 'next/link';
import { buttonVariants, Container } from '@/components/ui';
import { churchProfile } from '@/lib/church-profile';

export function Hero() {
  return (
    <section className="bg-navy-50">
      <Container className="flex flex-col items-start gap-6 py-16 sm:py-24">
        <h1 className="font-display text-4xl font-semibold text-navy-900 sm:text-5xl">{churchProfile.name}</h1>
        {/* Red is the tagline colour on the brand sheet, not just an error/urgent colour */}
        <p className="font-display text-xl italic text-red-700 sm:text-2xl">{churchProfile.tagline}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/im-new" className={buttonVariants({ intent: 'primary', size: 'lg' })}>
            Plan Your Visit
          </Link>
          <Link href="/watch" className={buttonVariants({ intent: 'secondary', size: 'lg' })}>
            Watch a Sermon
          </Link>
        </div>
      </Container>
    </section>
  );
}
