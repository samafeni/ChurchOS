'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Container, Card, CardHeader, CardBody, Input, Select, Button, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';
import type { PersonSummary } from '@churchos/shared-types';

type CertificateStatus = 'PENDING' | 'APPROVED' | 'SENT' | 'REVOKED';

interface CertificateRow {
  id: string;
  type: string;
  design: string;
  status: CertificateStatus;
  createdAt: string;
  revocationReason: string | null;
  person: { id: string; firstName: string; lastName: string; email: string };
}

const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'SENT', label: 'Sent' },
  { value: 'REVOKED', label: 'Revoked' },
];

const STATUS_TONE: Record<CertificateStatus, 'neutral' | 'green' | 'gold' | 'red'> = {
  PENDING: 'gold',
  APPROVED: 'green',
  SENT: 'green',
  REVOKED: 'red',
};

const TYPE_OPTIONS = [
  'BAPTISM',
  'FOUNDATION_CLASS',
  'WORKERS_IN_TRAINING',
  'MINISTERS_IN_TRAINING',
  'SCHOOL_OF_PRAYER',
  'RAPHA_NATIONS_HEALING',
  'MINISTRY_TEAM_TRAINING',
  'MEMBERSHIP_WELCOME',
].map((v) => ({ value: v, label: v.replace(/_/g, ' ') }));

const DESIGN_OPTIONS = [
  { value: 'A_OFFICIAL_RCCG', label: 'A — Official RCCG' },
  { value: 'B_SIMPLE_PROFESSIONAL', label: 'B — Simple Professional' },
  { value: 'C_MEMBERSHIP_WELCOME', label: 'C — Membership Welcome' },
];

export default function AdminCertificatesPage() {
  const { portalFetch } = usePortalApi();
  const [certificates, setCertificates] = useState<CertificateRow[] | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PersonSummary[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<PersonSummary | null>(null);

  const load = useCallback(async () => {
    const params = statusFilter ? `?status=${statusFilter}` : '';
    const data = await portalFetch<CertificateRow[]>(`/certificates${params}`);
    setCertificates(data);
  }, [portalFetch, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  async function approve(id: string) {
    await portalFetch(`/certificates/${id}/approve`, { method: 'POST' });
    await load();
  }

  async function revoke(id: string) {
    const reason = prompt('Reason for revoking this certificate?');
    if (!reason) return;
    await portalFetch(`/certificates/${id}/revoke`, { method: 'POST', body: JSON.stringify({ reason }) });
    await load();
  }

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    const result = await portalFetch<{ data: PersonSummary[] }>(`/people?q=${encodeURIComponent(searchQuery)}&limit=5`);
    setSearchResults(result.data);
  }

  async function handleIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPerson) return;
    const form = event.currentTarget;
    const formData = new FormData(form);
    await portalFetch('/certificates', {
      method: 'POST',
      body: JSON.stringify({
        personId: selectedPerson.id,
        type: formData.get('type'),
        design: formData.get('design'),
      }),
    });
    form.reset();
    setSelectedPerson(null);
    setSearchResults([]);
    setSearchQuery('');
    await load();
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Certificates</h1>
        <div className="w-56">
          <Select label="Status" options={STATUS_FILTER_OPTIONS} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} />
        </div>
      </div>

      {!certificates ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading certificates" />
        </div>
      ) : certificates.length === 0 ? (
        <EmptyState title="No certificates" description="Nothing matches this filter right now." />
      ) : (
        <div className="flex flex-col gap-3">
          {certificates.map((cert) => (
            <Card key={cert.id} className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-medium text-ink">{cert.person.firstName} {cert.person.lastName}</p>
                <p className="text-sm text-ink-soft">
                  {cert.type.replace(/_/g, ' ')} · {cert.design.replace(/_/g, ' ')} · {formatDate(cert.createdAt)}
                </p>
                {cert.revocationReason && <p className="text-sm text-red-700">Revoked: {cert.revocationReason}</p>}
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={STATUS_TONE[cert.status]}>{cert.status}</Badge>
                {cert.status === 'PENDING' && (
                  <Button size="sm" onClick={() => approve(cert.id)}>Approve &amp; Send</Button>
                )}
                {cert.status !== 'REVOKED' && (
                  <Button size="sm" intent="danger" onClick={() => revoke(cert.id)}>Revoke</Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Issue Manually</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                label="Find a person"
                placeholder="Search by name or email"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>
            <div className="self-end">
              <Button type="button" intent="secondary" onClick={handleSearch}>Search</Button>
            </div>
          </div>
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
          {selectedPerson && (
            <form onSubmit={handleIssue} className="flex flex-col gap-4 border-t border-ink/10 pt-4">
              <p className="text-sm text-ink">
                Issuing for <strong>{selectedPerson.firstName} {selectedPerson.lastName}</strong>{' '}
                <button type="button" className="text-navy underline" onClick={() => setSelectedPerson(null)}>
                  change
                </button>
              </p>
              <Select name="type" label="Certificate type" options={TYPE_OPTIONS} required />
              <Select name="design" label="Certificate design" options={DESIGN_OPTIONS} required />
              <div>
                <Button type="submit">Issue Certificate</Button>
              </div>
            </form>
          )}
        </CardBody>
      </Card>
    </Container>
  );
}
