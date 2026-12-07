import Image from 'next/image';
import { churchProfile } from '@/lib/church-profile';

export function AsideList({ title, items }: { title: string; items: [string, string][] }) {
  return (
    <div>
      <p className="text-[14px] font-semibold tracking-[0.28em] text-forest">{title.toUpperCase()}</p>
      <ol className="mt-8 flex flex-col">
        {items.map(([h, b], i) => (
          <li key={h} className="flex gap-5 border-t border-ivory-line py-6 first:border-t-0 first:pt-0">
            <span className="font-display text-[15px] text-brass-dark">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <p className="font-display text-xl text-midnight uppercase tracking-[0.01em]">{h}</p>
              <p className="mt-1.5 text-[#3E4456]">{b}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function VisitAside() {
  return (
    <div className="flex flex-col gap-8">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
        <Image src="/images/sunday-service.jpg" alt="Members at a Sunday service" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover object-[center_35%]" />
      </div>
      <AsideList
        title="Your first Sunday"
        items={[
          ['When', 'Sundays. Solemn Service 10:00 to 11:00am, a quiet, reverent hour. Celebration Service 11:00am to 1:00pm, joyful and vibrant, opening with Sunday School.'],
          ['Where', 'Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE.'],
          ['Coffee', 'Coffee and fellowship from 10:45am, between the two services.'],
        ]}
      />
      <div className="overflow-hidden rounded-2xl border border-ivory-line">
        <iframe
          src={`https://maps.google.com/maps?q=${encodeURIComponent(churchProfile.address)}&output=embed`}
          className="h-72 w-full"
          title="Map to Botcherby Community Centre"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
      <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className="-mt-4 self-start border-b border-brass pb-0.5 font-medium text-midnight">
        Get directions
      </a>
    </div>
  );
}
