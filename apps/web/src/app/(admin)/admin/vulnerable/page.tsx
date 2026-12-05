'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HeartHandshake, Lock } from 'lucide-react';
import { Container, Card, CardBody, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/format';

interface Row {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  email: string | null;
  note: string | null;
  since: string;
}

// Pastors only: everyone marked Vulnerable, with the private note.
export default function VulnerablePage() {
  const { portalFetch } = usePortalApi();
  const { person } = useAuth();
  const allowed = person?.roles.includes('SUPER_ADMIN') ?? false;
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    if (allowed) portalFetch<Row[]>('/people/vulnerable').then(setRows).catch(() => setRows([]));
  }, [portalFetch, allowed]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div>
        <h1 className="flex items-center gap-2 font-display text-2xl font-semibold text-ink">
          <HeartHandshake className="h-6 w-6 text-[#8A3B12]" aria-hidden /> Vulnerable members
        </h1>
        <p className="mt-1 flex items-center gap-1 text-[15px] text-ink-soft">
          <Lock className="h-4 w-4" aria-hidden /> Pastors only. To add someone, open their record and tick Vulnerable.
        </p>
      </div>
      {!allowed ? (
        <EmptyState title="Pastors only" description="Only Super Admins can see this list." />
      ) : rows === null ? (
        <Spinner label="Loading" />
      ) : rows.length === 0 ? (
        <EmptyState icon={<HeartHandshake className="h-8 w-8 text-ink-faint" />} title="No one is marked vulnerable" description="Open a person's record to mark them." />
      ) : (
        <div className="grid gap-3">
          {rows.map((r) => (
            <Card key={r.id}>
              <CardBody className="flex flex-col gap-1">
                <Link href={`/admin/people/${r.id}`} className="font-semibold text-midnight hover:underline">
                  {r.firstName} {r.lastName}
                </Link>
                <p className="text-[15px] text-ink-soft">
                  {[r.phone, r.email].filter(Boolean).join(' · ')} · since {formatDate(r.since)}
                </p>
                {r.note && <p className="text-[15px] text-ink">{r.note}</p>}
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </Container>
  );
}
