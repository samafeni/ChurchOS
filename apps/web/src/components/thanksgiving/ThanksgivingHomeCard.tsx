'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HeartHandshake } from 'lucide-react';
import { usePortalApi } from '@/hooks/usePortalApi';

// On the portal home during the season: invite the family to pick their Sunday.
export function ThanksgivingHomeCard() {
  const { portalFetch } = usePortalApi();
  const [show, setShow] = useState<null | { booked?: string }>(null);
  useEffect(() => {
    portalFetch<{ sundays: unknown[]; bookings: { label: string }[] }>('/thanksgiving/mine')
      .then((d) => setShow(d.bookings[0] ? { booked: d.bookings[0].label } : d.sundays.length ? {} : null))
      .catch(() => setShow(null));
  }, [portalFetch]);
  if (!show) return null;
  return (
    <Link href="/portal/thanksgiving" className="flex items-center gap-3 rounded-xl border border-brass/40 bg-brass/5 px-4 py-3 text-[15px] hover:bg-brass/10">
      <HeartHandshake className="h-5 w-5 shrink-0 text-brass" aria-hidden />
      <span className="flex-1 text-ink">
        {show.booked ? <><strong>Family thanksgiving:</strong> your family is down for {show.booked}. Invite family and friends!</> : <><strong>Family thanksgiving:</strong> pick a Sunday (January to March) for your family to give thanks.</>}
      </span>
      <span className="font-semibold text-navy">{show.booked ? 'Invite' : 'Choose'}</span>
    </Link>
  );
}
