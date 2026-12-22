'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Container, Card, Input, Select, Button, Badge, PastoralStatusBadge, Avatar, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { SexMaritalEditor } from '@/components/admin/SexMaritalEditor';
import type { PersonStatus, PastoralStatus } from '@churchos/shared-types';

interface AdminPersonRow {
  id: string;
  memberNumber: string | null;
  firstName: string;
  lastName: string;
  email: string;
  status: PersonStatus;
  pastoralStatus: PastoralStatus;
  photoUrl: string | null;
  gender?: string;
  maritalStatus?: string | null;
}

interface PeoplePage {
  data: AdminPersonRow[];
  page: number;
  limit: number;
  total: number;
}

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'VISITOR', label: 'Visitor' },
  { value: 'FIRST_TIMER', label: 'First Timer' },
  { value: 'MEMBER', label: 'Member' },
  { value: 'WORKER', label: 'Worker' },
  { value: 'MINISTER', label: 'Minister' },
  { value: 'LEADER', label: 'Leader' },
];

const PASTORAL_OPTIONS = [
  { value: '', label: 'All pastoral statuses' },
  { value: 'ENGAGED', label: 'Engaged' },
  { value: 'NEW', label: 'New' },
  { value: 'NEEDS_ATTENTION', label: 'Needs Attention' },
  { value: 'AT_RISK', label: 'At Risk' },
];

export default function AdminPeoplePage() {
  const { portalFetch } = usePortalApi();
  const [result, setResult] = useState<PeoplePage | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [pastoralStatus, setPastoralStatus] = useState('');
  const [page, setPage] = useState(1);
  const [missing, setMissing] = useState(false);

  // Menu links such as "New members" open this page already filtered.
  useEffect(() => {
    const preset = new URLSearchParams(window.location.search).get('pastoralStatus');
    if (preset) setPastoralStatus(preset);
  }, []);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (pastoralStatus) params.set('pastoralStatus', pastoralStatus);
    if (missing) params.set('missing', '1');
    const data = await portalFetch<PeoplePage>(`/people?${params.toString()}`);
    setResult(data);
  }, [portalFetch, q, status, pastoralStatus, missing, page]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">People</h1>
        <Link href="/admin/people/new">
          <Button>Add Person</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Input
          label="Search"
          placeholder="Name, email, phone, member no."
          value={q}
          onChange={(e) => {
            setPage(1);
            setQ(e.target.value);
          }}
        />
        <Select
          label="Status"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        />
        <Select
          label="Pastoral status"
          options={PASTORAL_OPTIONS}
          value={pastoralStatus}
          onChange={(e) => {
            setPage(1);
            setPastoralStatus(e.target.value);
          }}
        />
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={missing}
          onChange={(e) => {
            setPage(1);
            setMissing(e.target.checked);
          }}
          className="h-4 w-4 rounded border-ink/20"
        />
        Only people missing gender or marital status
      </label>

      {!result ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading people" />
        </div>
      ) : result.data.length === 0 ? (
        <EmptyState title="No people match these filters" description="Try clearing a filter or search term." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-ink/10 text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Gender &amp; marital status</th>
                <th className="px-4 py-3 font-medium">Member No.</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Pastoral</th>
              </tr>
            </thead>
            <tbody>
              {result.data.map((person) => (
                <tr key={person.id} className="border-b border-ink/5 last:border-0 hover:bg-navy-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/people/${person.id}`} className="flex items-center gap-3">
                      <Avatar firstName={person.firstName} lastName={person.lastName} photoUrl={person.photoUrl} size="sm" />
                      <div>
                        <p className="font-medium text-ink">{person.firstName} {person.lastName}</p>
                        <p className="text-ink-soft">{person.email}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <SexMaritalEditor personId={person.id} gender={person.gender} maritalStatus={person.maritalStatus} />
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{person.memberNumber ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge>{person.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <PastoralStatusBadge status={person.pastoralStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {result && result.total > result.limit && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-ink-soft">
            Page {result.page} of {Math.ceil(result.total / result.limit)} · {result.total} total
          </p>
          <div className="flex gap-2">
            <Button intent="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              intent="secondary"
              size="sm"
              disabled={page >= Math.ceil(result.total / result.limit)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </Container>
  );
}
