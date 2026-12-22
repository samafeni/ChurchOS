'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Container, Card, Button, Avatar, Spinner, EmptyState, Input } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import type { Family } from '@churchos/shared-types';

export default function AdminFamiliesPage() {
  const { portalFetch } = usePortalApi();
  const [families, setFamilies] = useState<Family[] | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    portalFetch<Family[]>('/families?limit=1000').then(setFamilies);
  }, [portalFetch]);

  const term = q.trim().toLowerCase();
  const shown = !families
    ? null
    : term
      ? families.filter((f) =>
          [f.householdName, ...f.members.map((m) => `${m.firstName} ${m.lastName} ${m.email ?? ''}`), ...f.children.map((c) => `${c.firstName} ${c.lastName}`)]
            .join(' ')
            .toLowerCase()
            .includes(term),
        )
      : families;

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Families</h1>
        <Link href="/admin/families/new">
          <Button>Add Household</Button>
        </Link>
      </div>

      {families && families.length > 0 && (
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-full max-w-md">
            <Input label="Search households" placeholder="Household, member or child name, email" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <p className="pb-2 text-sm text-ink-soft">
            {term ? `${shown?.length ?? 0} of ${families.length}` : families.length} household{families.length === 1 ? '' : 's'}
          </p>
        </div>
      )}

      {!families || !shown ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading families" />
        </div>
      ) : families.length === 0 ? (
        <EmptyState title="No households yet" description="Add a household to start grouping family members." />
      ) : shown.length === 0 ? (
        <EmptyState title="No households match" description="Try a different name or email." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((family) => (
            <Link key={family.id} href={`/admin/families/${family.id}`}>
              <Card className="flex flex-col gap-3 p-4 hover:border-navy-200">
                <p className="font-display font-semibold text-ink">{family.householdName}</p>
                <div className="flex -space-x-2">
                  {family.members.slice(0, 5).map((member) => (
                    <Avatar
                      key={member.id}
                      firstName={member.firstName}
                      lastName={member.lastName}
                      photoUrl={member.photoUrl}
                      size="sm"
                      className="ring-2 ring-white"
                    />
                  ))}
                </div>
                <p className="text-sm text-ink-soft">
                  {family.members.length} member{family.members.length === 1 ? '' : 's'}
                  {family.children.length > 0 && `, ${family.children.length} dependent${family.children.length === 1 ? '' : 's'}`}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Container>
  );
}
