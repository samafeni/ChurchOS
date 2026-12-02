import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { buttonVariants, Container, Card, CardBody } from '@/components/ui';
import { churchProfile } from '@/lib/church-profile';

export function ServiceTimesSection() {
  return (
    <Container className="py-12">
      <Card>
        <CardBody className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2">
            {churchProfile.serviceTimes.map((service) => (
              <div key={service.label} className="flex items-baseline gap-3">
                <span className="font-display text-[21px] font-semibold text-ink">{service.label}</span>
                <span className="text-ink-soft">{service.time}</span>
              </div>
            ))}
            <p className="mt-1 flex items-center gap-1.5 text-[15px] text-ink-soft">
              <MapPin className="h-4 w-4" aria-hidden />
              {churchProfile.address}
            </p>
          </div>
          <Link
            href={churchProfile.directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ intent: 'secondary' })}
          >
            Get Directions
          </Link>
        </CardBody>
      </Card>
    </Container>
  );
}
