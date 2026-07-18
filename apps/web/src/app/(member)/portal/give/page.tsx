'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HandCoins, BadgeCheck } from 'lucide-react';
import { Container, Card, CardBody, Badge, EmptyState, buttonVariants, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface Donation {
  id: string;
  category: string;
  amount: string;
  source: string;
  createdAt: string;
  specialProject: { name: string } | null;
}

interface GiftAidStatus {
  giftAidEligible: boolean;
  declarations: { id: string; declaredAt: string; isUkTaxpayer: boolean }[];
}

export default function MyGivingPage() {
  const { portalFetch } = usePortalApi();
  const [donations, setDonations] = useState<Donation[] | null>(null);
  const [giftAid, setGiftAid] = useState<GiftAidStatus | null>(null);

  useEffect(() => {
    portalFetch<Donation[]>('/giving/donations/me').then(setDonations);
    portalFetch<GiftAidStatus>('/giving/gift-aid/me').then(setGiftAid);
  }, [portalFetch]);

  if (!donations || !giftAid) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading giving history" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">My Giving</h1>
        <Link href="/give" className={buttonVariants({ intent: 'primary', size: 'sm' })}>
          Give Now
        </Link>
      </div>

      <Card>
        <CardBody className="flex items-center gap-3">
          <BadgeCheck className={giftAid.giftAidEligible ? 'h-6 w-6 text-green-700' : 'h-6 w-6 text-ink-faint'} />
          <div>
            <p className="font-medium text-ink">Gift Aid {giftAid.giftAidEligible ? 'active' : 'not yet declared'}</p>
            {!giftAid.giftAidEligible && (
              <Link href="/gift-aid" className="text-sm font-medium text-navy hover:underline">
                Complete a declaration
              </Link>
            )}
          </div>
        </CardBody>
      </Card>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">History</h2>
        {donations.length === 0 ? (
          <EmptyState icon={<HandCoins className="h-8 w-8 text-ink-faint" />} title="No giving recorded yet" />
        ) : (
          <div className="flex flex-col gap-2">
            {donations.map((donation) => (
              <Card key={donation.id}>
                <CardBody className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-ink">
                      {donation.category.replace(/_/g, ' ')}
                      {donation.specialProject && ` — ${donation.specialProject.name}`}
                    </p>
                    <p className="text-sm text-ink-soft">{new Date(donation.createdAt).toLocaleDateString('en-GB')}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone="neutral">{donation.source.replace(/_/g, ' ')}</Badge>
                    <span className="font-display font-semibold text-ink">£{Number(donation.amount).toFixed(2)}</span>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Annual statement PDF generation isn't built (needs a PDF library
          decision beyond this bundle) — the history above covers the same
          data in the meantime. */}
    </Container>
  );
}
