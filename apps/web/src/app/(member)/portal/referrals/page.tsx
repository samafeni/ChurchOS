'use client';

import { useEffect, useState } from 'react';
import { Star, Share2 } from 'lucide-react';
import { Container, Card, CardBody, Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { cn } from '@/lib/utils';
import { church } from '@churchos/church-config';

interface ReferralData {
  referralCode: string;
  totalReferred: number;
  milestones: { milestone: number; achievedAt: string }[];
}

const MILESTONE_LABELS: Record<number, string> = {
  1: 'Your first invitation answered',
  3: `Personal thank-you from ${church.pastors.formal}`,
  5: 'Personal email + church mention',
  10: 'Kingdom Builder badge 🌟 + a personal call',
};

export default function ReferralsPage() {
  const { portalFetch } = usePortalApi();
  const [data, setData] = useState<ReferralData | null>(null);

  useEffect(() => {
    portalFetch<ReferralData>('/referrals/me').then(setData);
  }, [portalFetch]);

  if (!data) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading invitations" />
      </Container>
    );
  }

  const achievedMilestones = new Set(data.milestones.map((m) => m.milestone));
  const shareUrl = `${church.siteUrl}/im-new?ref=${data.referralCode}`;

  async function share() {
    if (navigator.share) {
      await navigator.share({ title: `Join me at ${church.name}`, url: shareUrl }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(shareUrl);
    }
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Invite someone to church</h1>
      <p className="-mt-6 text-[15px] text-ink-soft">Share your personal invitation link with friends, family and neighbours. When they join, it shows here.</p>

      <Card>
        <CardBody className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-3xl font-semibold text-ink">{data.totalReferred}</p>
            <p className="text-sm text-ink-soft">people joined through your invitation</p>
          </div>
          <Button intent="primary" onClick={share}>
            <Share2 className="h-4 w-4" /> Share my invitation
          </Button>
        </CardBody>
      </Card>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Milestones</h2>
        <div className="flex flex-col gap-2">
          {[1, 3, 5, 10].map((milestone) => {
            const achieved = achievedMilestones.has(milestone);
            return (
              <Card key={milestone} className={cn(!achieved && 'opacity-50')}>
                <CardBody className="flex items-center gap-3">
                  <Star className={achieved ? 'h-5 w-5 text-gold-600' : 'h-5 w-5 text-ink-faint'} />
                  <div>
                    <p className="font-medium text-ink">
                      {milestone} join{milestone > 1 ? 's' : ''}
                    </p>
                    <p className="text-sm text-ink-soft">{MILESTONE_LABELS[milestone]}</p>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </section>
    </Container>
  );
}
