'use client';

import { useState } from 'react';
import { Select, Card, CardBody } from '@/components/ui';
import { GiftAidForm } from '@/components/forms/GiftAidForm';
import { BankDetailsCard } from './BankDetailsCard';
import { churchProfile } from '@/lib/church-profile';

const CATEGORIES = [
  { value: 'TITHE', label: 'Tithe' },
  { value: 'OFFERING', label: 'Offering' },
  { value: 'THANKSGIVING', label: 'Thanksgiving' },
  { value: 'BUILDING_FUND', label: 'Building Fund' },
  { value: 'MISSION_GIVING', label: 'Mission Giving' },
  { value: 'SPECIAL_PROJECT', label: 'Special Project' },
];

export interface SpecialProjectSummary {
  id: string;
  name: string;
  description: string | null;
  targetAmount: string;
  currentAmount: string;
  endDate: string;
}

export function GiveFlow({ specialProjects }: { specialProjects: SpecialProjectSummary[] }) {
  const [category, setCategory] = useState('TITHE');
  const [isUkTaxpayer, setIsUkTaxpayer] = useState<'yes' | 'no' | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <Select label="What would you like to give to?" value={category} onChange={(e) => setCategory(e.target.value)} options={CATEGORIES} />

      {category === 'TITHE' && (
        <p className="rounded-md border border-dashed border-ink/15 px-4 py-3 text-[15px] text-ink-soft">
          Members: your Tithe Card is available from your portal once you&apos;re signed in.
        </p>
      )}

      {category === 'SPECIAL_PROJECT' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {specialProjects.length === 0 ? (
            <p className="text-[15px] text-ink-soft">No special projects are open right now.</p>
          ) : (
            specialProjects.map((project) => {
              const target = Number(project.targetAmount);
              const current = Number(project.currentAmount);
              const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
              return (
                <Card key={project.id}>
                  <CardBody>
                    <p className="font-display font-semibold text-ink">{project.name}</p>
                    {project.description && <p className="mt-1 text-[15px] text-ink-soft">{project.description}</p>}
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-navy-50">
                      <div className="h-full bg-gold-600" style={{ width: `${percent}%` }} />
                    </div>
                    <p className="mt-1 text-[14px] text-ink-faint">
                      £{current.toLocaleString()} of £{target.toLocaleString()} · ends{' '}
                      {new Date(project.endDate).toLocaleDateString('en-GB')}
                    </p>
                  </CardBody>
                </Card>
              );
            })
          )}
        </div>
      )}

      <Select
        label="Are you a UK taxpayer?"
        value={isUkTaxpayer ?? ''}
        onChange={(e) => setIsUkTaxpayer(e.target.value as 'yes' | 'no')}
        options={[
          { value: '', label: 'Select an option' },
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No / outside the UK' },
        ]}
      />

      {isUkTaxpayer === 'yes' && (
        <div className="flex flex-col gap-4">
          <p className="text-[15px] text-ink-soft">
            Complete a Gift Aid declaration first — it means we can claim an extra 25p for every £1 you give, at no
            cost to you.
          </p>
          <GiftAidForm />
        </div>
      )}

      {isUkTaxpayer !== null && (
        <div className="flex flex-col gap-4">
          {churchProfile.stewardshipGivingUrl ? (
            <a
              href={churchProfile.stewardshipGivingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-navy hover:underline"
            >
              Give via Stewardship →
            </a>
          ) : (
            <p className="rounded-md border border-dashed border-ink/15 px-4 py-3 text-[15px] text-ink-soft">
              Add the church&apos;s Stewardship giving page link in Settings — not linked yet.
            </p>
          )}

          {isUkTaxpayer === 'yes' && (
            <>
              <p className="text-[15px] text-ink-soft">Or give directly by bank transfer:</p>
              <BankDetailsCard />
            </>
          )}
        </div>
      )}
    </div>
  );
}
