'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, ChevronRight } from 'lucide-react';
import { Container, Card, CardBody, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface Cert {
  id: string;
  title: string;
  approvedAt: string | null;
  createdAt: string;
}

const ukDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

export default function MyCertificatesPage() {
  const { portalFetch } = usePortalApi();
  const [certs, setCerts] = useState<Cert[] | null>(null);

  useEffect(() => {
    portalFetch<Cert[]>('/certificates/me').then(setCerts);
  }, [portalFetch]);

  return (
    <Container className="py-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-2xl font-semibold text-ink">My certificates</h1>
        <p className="mt-1 text-[15px] text-ink-soft">Certificates approved by the church. Open one to view or download it as a PDF.</p>

        {!certs ? (
          <div className="flex justify-center py-16">
            <Spinner label="Loading certificates" />
          </div>
        ) : certs.length === 0 ? (
          <Card className="mt-6">
            <CardBody className="text-[15px] text-ink-soft">
              No certificates yet. They appear here when you complete a course and the church approves your certificate.
            </CardBody>
          </Card>
        ) : (
          <ul className="mt-6 flex flex-col gap-3">
            {certs.map((c) => (
              <li key={c.id}>
                <Link href={`/portal/certificates/${c.id}`} className="block">
                  <Card className="transition hover:border-brass">
                    <CardBody className="flex items-center gap-4">
                      <Award className="h-7 w-7 shrink-0 text-brass-dark" aria-hidden />
                      <div className="flex-1">
                        <p className="font-semibold text-midnight">{c.title}</p>
                        <p className="text-[14px] text-ink-soft">Awarded {ukDate(c.approvedAt ?? c.createdAt)}</p>
                      </div>
                      <ChevronRight className="h-5 w-5 text-ink-soft" aria-hidden />
                    </CardBody>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Container>
  );
}
