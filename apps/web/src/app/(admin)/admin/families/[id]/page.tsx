'use client';

import { useConfirm } from '@/components/ui/ConfirmDialog';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { CheckCircle2 } from 'lucide-react';
import { Container, Card, CardHeader, CardBody, Input, Select, Button, Avatar, Spinner } from '@/components/ui';
import Link from 'next/link';
import { usePortalApi } from '@/hooks/usePortalApi';
import { SexMaritalEditor } from '@/components/admin/SexMaritalEditor';
import { formatDate, formatDmy } from '@/lib/format';
import type { Family, PersonSummary, FamilyRole } from '@churchos/shared-types';

const ROLE_OPTIONS: { value: FamilyRole; label: string }[] = [
  { value: 'HEAD', label: 'Head' },
  { value: 'SPOUSE', label: 'Spouse' },
  { value: 'DEPENDENT', label: 'Dependent' },
];

const GENDER_OPTIONS = [
  { value: '', label: 'Choose…' },
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
];

const MARITAL_CHOICES = [
  { value: '', label: 'Choose…' },
  { value: 'SINGLE', label: 'Single' },
  { value: 'MARRIED', label: 'Married' },
  { value: 'WIDOWED', label: 'Widowed' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'SEPARATED', label: 'Separated' },
];

export default function AdminFamilyDetailPage() {
  const ask = useConfirm();
  const { id } = useParams<{ id: string }>();
  const { portalFetch } = usePortalApi();
  const router = useRouter();
  const { person } = useAuth();
  const canDelete = (['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'] as const).some((r) => person?.roles.includes(r));
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [family, setFamily] = useState<Family | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PersonSummary[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const load = useCallback(async () => {
    const data = await portalFetch<Family>(`/families/${id}`);
    setFamily(data);
  }, [portalFetch, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleRenameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    await portalFetch(`/families/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ householdName: formData.get('householdName') }),
    });
    await load();
  }

  async function handleSizeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const size = Number(new FormData(event.currentTarget).get('expectedSize'));
    if (!Number.isInteger(size) || size < 1 || size > 20) return;
    await portalFetch(`/families/${id}`, { method: 'PATCH', body: JSON.stringify({ expectedSize: size }) });
    await load();
  }

  async function handleDelete() {
    setDeleteError(null);
    const ok = await ask({
      title: `Delete "${family?.householdName ?? 'this household'}"?`,
      impact: [
        'Adults stay on the system with their member numbers but are no longer in a household.',
        'Children\'s records and pending invites in this household are deleted, and the welcome gift code stops working.',
      ],
      confirmLabel: 'Delete household',
    });
    if (!ok) return;
    try {
      await portalFetch(`/families/${id}`, { method: 'DELETE' });
      router.push('/admin/families');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'The household was not deleted. Please try again.');
    }
  }

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const result = await portalFetch<{ data: PersonSummary[] }>(`/people?q=${encodeURIComponent(searchQuery)}&limit=5`);
      setSearchResults(result.data);
    } finally {
      setIsSearching(false);
    }
  }

  async function addMember(personId: string, role: FamilyRole) {
    await portalFetch(`/people/${personId}`, { method: 'PATCH', body: JSON.stringify({ familyId: id, familyRole: role }) });
    setSearchResults((prev) => prev.filter((p) => p.id !== personId));
    await load();
  }

  async function removeMember(personId: string) {
    const m = family?.members.find((x) => x.id === personId);
    if (!(await ask({ title: `Remove ${m ? m.firstName + ' ' + m.lastName : 'this person'} from the household?`, impact: ['They are unlinked from this household and its welcome gift count.', 'They stay on the system with their member number.'], confirmLabel: 'Remove from household' }))) return;
    await portalFetch(`/people/${personId}`, { method: 'PATCH', body: JSON.stringify({ familyId: null, familyRole: null }) });
    await load();
  }

  async function changeMemberRole(personId: string, role: FamilyRole) {
    // Only one head at a time: making someone head moves the old head aside.
    if (role === 'HEAD') {
      await portalFetch(`/families/${id}/head`, { method: 'POST', body: JSON.stringify({ personId }) });
    } else {
      await portalFetch(`/people/${personId}`, { method: 'PATCH', body: JSON.stringify({ familyRole: role }) });
    }
    await load();
  }

  async function handleAddChild(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Capture before the first `await` — the DOM nulls `currentTarget` once
    // the event finishes dispatching, which happens well before an async
    // handler resumes.
    const form = event.currentTarget;
    const formData = new FormData(form);
    await portalFetch(`/families/${id}/children`, {
      method: 'POST',
      body: JSON.stringify({
        firstName: formData.get('firstName'),
        lastName: formData.get('lastName'),
        dateOfBirth: formData.get('dateOfBirth'),
        gender: formData.get('gender'),
        maritalStatus: formData.get('maritalStatus'),
      }),
    });
    form.reset();
    await load();
  }

  async function removeChild(childId: string) {
    const c = family?.children?.find((x) => x.id === childId);
    if (!(await ask({ title: `Delete ${c ? c.firstName + "'s" : 'this'} dependent record?`, impact: 'The child\'s name, date of birth and details are deleted from this household.', confirmLabel: 'Delete record' }))) return;
    await portalFetch(`/families/${id}/children/${childId}`, { method: 'DELETE' });
    await load();
  }

  if (!family) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading household" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <Card>
        <CardHeader>
          <h1 className="font-display text-xl font-semibold text-ink">Household</h1>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleRenameSubmit} className="flex items-end gap-3">
            <div className="flex-1">
              <Input name="householdName" label="Household name" defaultValue={family.householdName} />
            </div>
            <Button type="submit">Save</Button>
          </form>
          <form onSubmit={handleSizeSubmit} className="mt-4 flex items-end gap-3">
            <div className="w-40">
              <Input
                name="expectedSize"
                type="number"
                min={1}
                max={20}
                label="People in household"
                defaultValue={family.expectedSize ?? ''}
                key={family.expectedSize ?? 'none'}
              />
            </div>
            <Button type="submit" intent="secondary">Update size</Button>
            <p className="pb-2 text-[14px] text-ink-soft">
              {family.members.length + family.children.length} added.
              {family.giftCode ? '' : ' The gift code is issued once everyone is added.'}
            </p>
          </form>
        </CardBody>
      </Card>

      {!!family.gaps?.length && !family.giftCollectedAt && (
        <Card>
          <CardBody>
            <p className="text-[14px] font-semibold tracking-[0.2em] text-amber-700">RECORD INCOMPLETE</p>
            <p className="mt-1 text-[15px] text-ink">
              {family.giftCode ? 'The gift code is hidden from the family and cannot be redeemed' : 'No gift code will be issued'} until these are added:
            </p>
            <ul className="mt-2 list-disc pl-5 text-[15px] text-ink">
              {family.gaps.map((g) => <li key={g}>{g}</li>)}
            </ul>
          </CardBody>
        </Card>
      )}

      {family.giftCode && (
        <Card>
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold tracking-[0.2em] text-forest">WELCOME GIFT CODE</p>
              <p className="flex items-center gap-2 font-display text-[24px] tracking-[0.06em] text-midnight">
                {family.giftCollectedAt && <CheckCircle2 className="h-6 w-6 text-green-600" aria-label="Redeemed" />}
                {family.giftCode}
              </p>
            </div>
            <p className={`text-[16px] ${family.giftCollectedAt ? 'font-semibold text-green-700' : 'text-ink-soft'}`}>
              {family.giftCollectedAt ? `Redeemed on ${formatDmy(family.giftCollectedAt)}` : family.gaps?.length ? 'On hold: record incomplete' : 'Not redeemed yet'}
            </p>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Members</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {family.members.length === 0 ? (
            <p className="text-sm text-ink-soft">No members linked yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {family.members.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ink/10 p-3">
                  <div className="flex items-start gap-3">
                    <Link href={`/admin/people/${member.id}`} title="Open and edit details">
                      <Avatar firstName={member.firstName} lastName={member.lastName} photoUrl={member.photoUrl} size="sm" />
                    </Link>
                    <div>
                      <Link href={`/admin/people/${member.id}`} className="font-medium text-ink underline-offset-2 hover:underline">
                        {member.firstName} {member.lastName}
                      </Link>
                      <p className="text-sm text-ink-soft">{member.email}</p>
                      <div className="mt-2">
                        <SexMaritalEditor
                          personId={member.id}
                          gender={(member as { gender?: string }).gender}
                          maritalStatus={(member as { maritalStatus?: string | null }).maritalStatus}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      key={`${member.id}-${member.familyRole ?? 'none'}`}
                      defaultValue={member.familyRole ?? 'DEPENDENT'}
                      onChange={(e) => changeMemberRole(member.id, e.target.value as FamilyRole)}
                      className="h-9 rounded-md border border-ink/15 bg-white px-2 text-sm"
                    >
                      {ROLE_OPTIONS.map((role) => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                    <Button intent="secondary" size="sm" onClick={() => removeMember(member.id)}>
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-2 border-t border-ink/10 pt-4">
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  label="Find an existing person to add"
                  placeholder="Search by name or email"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <div className="self-end">
                <Button type="button" intent="secondary" onClick={handleSearch} disabled={isSearching}>
                  {isSearching ? 'Searching…' : 'Search'}
                </Button>
              </div>
            </div>
            {searchResults.length > 0 && (
              <ul className="flex flex-col gap-2">
                {searchResults.map((result) => (
                  <li key={result.id} className="flex items-center justify-between rounded-md border border-ink/10 p-2">
                    <span className="text-sm text-ink">
                      {result.firstName} {result.lastName} · {result.email}
                    </span>
                    <Button size="sm" onClick={() => addMember(result.id, 'DEPENDENT')}>
                      Add
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Dependents (under 14)</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {family.children.length === 0 ? (
            <p className="text-sm text-ink-soft">No dependents recorded yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {family.children.map((child) => (
                <li key={child.id} className="flex items-center justify-between rounded-md border border-ink/10 p-3">
                  <div>
                    <p className="font-medium text-ink">{child.firstName} {child.lastName}</p>
                    <p className="text-sm text-ink-soft">Born {formatDate(child.dateOfBirth)}</p>
                  </div>
                  <Button intent="secondary" size="sm" onClick={() => removeChild(child.id)}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddChild} className="grid grid-cols-1 gap-3 border-t border-ink/10 pt-4 sm:grid-cols-2">
            <Input name="firstName" label="First name" required />
            <Input name="lastName" label="Last name" required />
            <Input name="dateOfBirth" type="date" label="Date of birth" required />
            <Select name="gender" label="Gender" options={GENDER_OPTIONS} defaultValue="" required />
            <Select name="maritalStatus" label="Marital status" options={MARITAL_CHOICES} defaultValue="SINGLE" required />
            <div className="sm:col-span-2">
              <Button type="submit">Add Dependent</Button>
            </div>
          </form>
        </CardBody>
      </Card>
      {canDelete && (
        <Card>
          <CardBody className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-ink">Delete household</h2>
            <p className="text-[15px] text-ink-soft">
              For test or duplicate households. Adults stay on the system with their member numbers but are no longer in a household.
              Children and pending invites in this household are removed. This cannot be undone.
            </p>
            {family.giftCollectedAt ? (
              <p className="text-[15px] font-semibold text-ink">This household has redeemed its welcome gift, so it is kept.</p>
            ) : (
              <div>
                <Button type="button" intent="danger" onClick={handleDelete}>Delete household</Button>
              </div>
            )}
            {deleteError && <p className="text-[15px] text-red-700">{deleteError}</p>}
          </CardBody>
        </Card>
      )}
    </Container>
  );
}
