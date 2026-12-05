'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Container, Card, CardHeader, CardBody, Input, Select, Textarea, Button, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatCurrency, formatDate } from '@/lib/format';
import type { PersonSummary } from '@churchos/shared-types';
import { GivingTools } from '@/components/admin/GivingTools';
import { FUNDS } from '@/components/giving/BankTransferForm';

interface DonationRow {
  id: string;
  category: string;
  amount: string;
  source: string;
  createdAt: string;
  giftDate: string | null;
  giverName: string | null;
  person: { id: string; firstName: string; lastName: string; email: string } | null;
  specialProject: { id: string; name: string } | null;
}

interface SpecialProjectRow {
  id: string;
  name: string;
  description: string | null;
  targetAmount: string;
  currentAmount: number;
  endDate: string;
  isClosed: boolean;
}

const CATEGORY_OPTIONS = [...FUNDS, { value: 'SPECIAL_PROJECT', label: 'Special project' }];

export default function AdminGivingPage() {
  const { portalFetch } = usePortalApi();
  const [donations, setDonations] = useState<DonationRow[] | null>(null);
  const [projects, setProjects] = useState<SpecialProjectRow[] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PersonSummary[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<PersonSummary | null>(null);

  const load = useCallback(async () => {
    const [donationData, projectData] = await Promise.all([
      portalFetch<DonationRow[]>('/giving/donations'),
      portalFetch<SpecialProjectRow[]>('/giving/special-projects'),
    ]);
    setDonations(donationData);
    setProjects(projectData);
  }, [portalFetch]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    const result = await portalFetch<{ data: PersonSummary[] }>(`/people?q=${encodeURIComponent(searchQuery)}&limit=5`);
    setSearchResults(result.data);
  }

  async function handleRecordDonation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    await portalFetch('/giving/donations', {
      method: 'POST',
      body: JSON.stringify({
        personId: selectedPerson?.id,
        category: formData.get('category'),
        amount: Number(formData.get('amount')),
        source: 'MANUAL_BANK_TRANSFER',
        specialProjectId: formData.get('specialProjectId') || undefined,
      }),
    });
    form.reset();
    setSelectedPerson(null);
    setSearchResults([]);
    setSearchQuery('');
    await load();
  }

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    await portalFetch('/giving/special-projects', {
      method: 'POST',
      body: JSON.stringify({
        name: formData.get('name'),
        description: formData.get('description') || undefined,
        targetAmount: Number(formData.get('targetAmount')),
        endDate: formData.get('endDate'),
      }),
    });
    form.reset();
    await load();
  }

  if (!donations || !projects) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading giving" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Giving</h1>

      <GivingTools />

      <h2 className="mt-4 font-display text-xl font-semibold text-ink">All gifts</h2>

      {donations.length === 0 ? (
        <EmptyState title="No donations recorded yet" description="Manually recorded transfers will show up here." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Donor</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Date</th>
              </tr>
            </thead>
            <tbody>
              {donations.map((donation) => (
                <tr key={donation.id} className="border-b border-ink/5 last:border-0">
                  <td className="px-4 py-3">{donation.person ? `${donation.person.firstName} ${donation.person.lastName}` : donation.giverName || 'Anonymous'}</td>
                  <td className="px-4 py-3 text-ink-soft">
                    {donation.category.replace(/_/g, ' ')}
                    {donation.specialProject && ` · ${donation.specialProject.name}`}
                  </td>
                  <td className="px-4 py-3 font-medium text-ink">{formatCurrency(Number(donation.amount))}</td>
                  <td className="px-4 py-3 text-ink-soft">{donation.source.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-3 text-ink-soft">{formatDate(donation.giftDate ?? donation.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Record a Manual Donation</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                label="Donor (optional — leave blank for anonymous)"
                placeholder="Search by name or email"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                disabled={!!selectedPerson}
              />
            </div>
            <div className="self-end">
              <Button type="button" intent="secondary" onClick={handleSearch} disabled={!!selectedPerson}>
                Search
              </Button>
            </div>
          </div>
          {selectedPerson && (
            <p className="text-sm text-ink">
              Recording for <strong>{selectedPerson.firstName} {selectedPerson.lastName}</strong>{' '}
              <button type="button" className="text-navy underline" onClick={() => setSelectedPerson(null)}>change</button>
            </p>
          )}
          {searchResults.length > 0 && !selectedPerson && (
            <ul className="flex flex-col gap-2">
              {searchResults.map((result) => (
                <li key={result.id} className="flex items-center justify-between rounded-md border border-ink/10 p-2">
                  <span className="text-sm text-ink">{result.firstName} {result.lastName} · {result.email}</span>
                  <Button size="sm" onClick={() => setSelectedPerson(result)}>Select</Button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleRecordDonation} className="grid grid-cols-1 gap-4 border-t border-ink/10 pt-4 sm:grid-cols-2">
            <Select name="category" label="Category" options={CATEGORY_OPTIONS} required />
            <Input name="amount" type="number" step="0.01" label="Amount (£)" required />
            <Select
              name="specialProjectId"
              label="Special project (optional)"
              options={[{ value: '', label: 'None' }, ...projects.map((p) => ({ value: p.id, label: p.name }))]}
            />
            <div className="sm:col-span-2">
              <Button type="submit">Record Donation</Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Special Projects</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {projects.length === 0 ? (
            <p className="text-sm text-ink-soft">No special projects yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {projects.map((project) => (
                <li key={project.id} className="flex items-center justify-between rounded-md border border-ink/10 p-3">
                  <div>
                    <p className="font-medium text-ink">{project.name}</p>
                    <p className="text-sm text-ink-soft">
                      {formatCurrency(project.currentAmount)} of {formatCurrency(Number(project.targetAmount))} · ends {formatDate(project.endDate)}
                    </p>
                  </div>
                  {project.isClosed && <Badge>Closed</Badge>}
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleCreateProject} className="grid grid-cols-1 gap-4 border-t border-ink/10 pt-4 sm:grid-cols-2">
            <Input name="name" label="Project name" required />
            <Input name="targetAmount" type="number" step="0.01" label="Target amount (£)" required />
            <Input name="endDate" type="date" label="End date" required />
            <Textarea name="description" label="Description (optional)" />
            <div className="sm:col-span-2">
              <Button type="submit">Create Project</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </Container>
  );
}
