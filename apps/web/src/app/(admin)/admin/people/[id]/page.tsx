'use client';

import { useConfirm } from '@/components/ui/ConfirmDialog';
import { MergeDuplicate } from '@/components/admin/MergeDuplicate';
import { EmailCopies } from '@/components/admin/EmailCopies';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Container, Card, CardHeader, CardBody, Input, Select, Textarea, Button, Spinner, Badge, Avatar } from '@/components/ui';

import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';
import { AccessRoles } from '@/components/admin/AccessRoles';
import { VulnerableFlag } from '@/components/admin/VulnerableFlag';
import { FollowUpHistory } from '@/components/admin/FollowUpHistory';
import { formatDate } from '@/lib/format';
import { joinedLabel } from '@/components/forms/JoinedMonth';
import { GENDER_OPTIONS, MARITAL_OPTIONS } from '@/components/admin/SexMaritalEditor';

interface AdminPerson {
  id: string;
  memberNumber: string | null;
  joinedChurchAt: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  gender: string;
  maritalStatus: string | null;
  dateOfBirth: string | null;
  status: string;
  lifecycleStage: string;
  pastoralStatus: string;
  isBaptised: boolean;
  giftAidEligible: boolean;
  createdAt: string;
  photoUrl?: string | null;
  hasPhoto?: boolean;
}

interface PastoralNote {
  id: string;
  content: string;
  createdAt: string;
  author: { firstName: string; lastName: string };
}

interface AuditLogEntry {
  id: string;
  action: string;
  createdAt: string;
}

const nice = (v: string) => v.charAt(0) + v.slice(1).toLowerCase().replace(/_/g, ' ');
const STATUS_OPTIONS = ['VISITOR', 'FIRST_TIMER', 'MEMBER', 'WORKER', 'MINISTER', 'LEADER'].map((v) => ({ value: v, label: nice(v) }));
const LIFECYCLE_OPTIONS = [
  'VISITOR',
  'FIRST_TIMER',
  'MEMBER',
  'FOUNDATION_CLASS',
  'WORKERS_IN_TRAINING',
  'WORKER',
  'MINISTERS_IN_TRAINING',
  'MINISTER',
  'LEADER',
].map((v) => ({ value: v, label: nice(v) }));
const PASTORAL_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'ENGAGED', label: 'Engaged' },
  { value: 'NEEDS_ATTENTION', label: 'Needs attention' },
  { value: 'AT_RISK', label: 'At risk (drifting away)' },
];

export default function AdminPersonDetailPage() {
  const ask = useConfirm();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { portalFetch } = usePortalApi();
  const { person: me } = useAuth();
  const superAdmin = !!me?.roles?.includes('SUPER_ADMIN');
  async function removePhoto() {
    if (!person) return;
    if (!(await ask({
      title: `Remove ${person.firstName} ${person.lastName}'s photo?`,
      impact: ['Use this for a photo that is unsuitable for church. It is deleted straight away and their initials show instead.', 'They can upload a new photo themselves.'],
      confirmLabel: 'Remove photo',
    }))) return;
    await portalFetch(`/people/${person.id}/photo`, { method: 'DELETE' });
    setPerson((p) => (p ? { ...p, photoUrl: null, hasPhoto: false } : p));
  }

  const [person, setPerson] = useState<AdminPerson | null>(null);
  const [notes, setNotes] = useState<PastoralNote[] | null>(null);
  const [activityLog, setActivityLog] = useState<AuditLogEntry[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [isAddingNote, setIsAddingNote] = useState(false);

  const load = useCallback(async () => {
    const [personData, notesData, activityData] = await Promise.all([
      portalFetch<AdminPerson>(`/people/${id}`),
      portalFetch<PastoralNote[]>(`/people/${id}/pastoral-notes`),
      portalFetch<AuditLogEntry[]>(`/people/${id}/activity-log`),
    ]);
    setPerson(personData);
    setNotes(notesData);
    setActivityLog(activityData);
  }, [portalFetch, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    setIsSaving(true);
    const formData = new FormData(event.currentTarget);

    try {
      const updated = await portalFetch<AdminPerson>(`/people/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: formData.get('firstName'),
          lastName: formData.get('lastName'),
          email: formData.get('email'),
          phone: formData.get('phone') || undefined,
          dateOfBirth: formData.get('dateOfBirth') || undefined,
          ...(superAdmin ? { gender: formData.get('gender') || undefined, maritalStatus: formData.get('maritalStatus') || undefined } : {}),
          status: formData.get('status'),
          lifecycleStage: formData.get('lifecycleStage'),
          pastoralStatus: formData.get('pastoralStatus'),
          isBaptised: formData.get('isBaptised') === 'on',
          giftAidEligible: formData.get('giftAidEligible') === 'on',
        }),
      });
      setPerson(updated);
      setSaved(true);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAddNote() {
    if (!newNote.trim()) return;
    setIsAddingNote(true);
    try {
      await portalFetch(`/people/${id}/pastoral-notes`, { method: 'POST', body: JSON.stringify({ content: newNote }) });
      setNewNote('');
      const notesData = await portalFetch<PastoralNote[]>(`/people/${id}/pastoral-notes`);
      setNotes(notesData);
    } finally {
      setIsAddingNote(false);
    }
  }

  async function handleAnonymize() {
    if (
      !(await ask({
        title: `Anonymise ${person?.firstName ?? ''} ${person?.lastName ?? ''}?`,
        impact: [
          'Their name, contact details, address and date of birth are wiped, all their access is removed and they are signed out everywhere.',
          'Giving records are kept for the accounts, without their identity (UK GDPR right to erasure).',
        ],
        confirmLabel: 'Anonymise',
      }))
    )
      return;
    await portalFetch(`/people/${id}`, { method: 'DELETE' });
    router.push('/admin/people');
  }

  if (!person || !notes || !activityLog) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading person" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar firstName={person.firstName} lastName={person.lastName} photoUrl={person.photoUrl} size="xl" />
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            {person.firstName} {person.lastName}
          </h1>
          {person.memberNumber && <p className="mt-1 text-sm text-ink-soft">Member No. {person.memberNumber}</p>}
          {person.joinedChurchAt && <p className="mt-1 text-sm text-ink-soft">Attending since {joinedLabel(person.joinedChurchAt)}</p>}
          {person.hasPhoto && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button size="sm" intent="secondary" onClick={removePhoto}>Remove unsuitable photo</Button>
              {!person.photoUrl && <span className="text-xs text-ink-soft">They have a photo; it&apos;s shown only to people in their groups and Super Admins.</span>}
            </div>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Details</h2>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input name="firstName" label="First name" defaultValue={person.firstName} required />
              <Input name="lastName" label="Last name" defaultValue={person.lastName} required />
              <Input name="email" type="email" label="Email" defaultValue={person.email} required />
              <Input name="phone" type="tel" label="Phone" defaultValue={person.phone ?? ''} />
              <Input name="dateOfBirth" type="date" label="Date of birth" defaultValue={person.dateOfBirth?.slice(0, 10) ?? ''} />
              <Select name="gender" label="Gender" options={[{ value: '', label: 'Choose…' }, ...GENDER_OPTIONS]} defaultValue={person.gender === 'NOT_SPECIFIED' ? '' : person.gender} disabled={!superAdmin} required={superAdmin} />
              <Select name="maritalStatus" label="Marital status" options={[{ value: '', label: 'Choose…' }, ...MARITAL_OPTIONS]} defaultValue={person.maritalStatus ?? ''} disabled={!superAdmin} required={superAdmin} />
              {!superAdmin && <p className="text-xs text-ink-soft sm:col-span-2">Only a Super Admin can change gender or marital status.</p>}
              <Select name="status" label="Status" options={STATUS_OPTIONS} defaultValue={person.status} />
              <Select name="lifecycleStage" label="Lifecycle stage" options={LIFECYCLE_OPTIONS} defaultValue={person.lifecycleStage} />
              <Select name="pastoralStatus" label="Pastoral status" options={PASTORAL_OPTIONS} defaultValue={person.pastoralStatus} />
            </div>

            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="isBaptised" defaultChecked={person.isBaptised} className="h-4 w-4 rounded border-ink/20" />
              Baptised
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="giftAidEligible" defaultChecked={person.giftAidEligible} className="h-4 w-4 rounded border-ink/20" />
              Gift Aid eligible
            </label>

            {saved && <p className="text-sm text-green-700">Saved.</p>}

            <div>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? 'Saving…' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <FollowUpHistory personId={id} />
      <VulnerableFlag personId={id} />
      <AccessRoles personId={id} />

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Pastoral Notes</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Textarea label="Add a note" value={newNote} onChange={(e) => setNewNote(e.target.value)} rows={3} />
            <div>
              <Button size="sm" onClick={handleAddNote} disabled={isAddingNote || !newNote.trim()}>
                {isAddingNote ? 'Adding…' : 'Add Note'}
              </Button>
            </div>
          </div>

          {notes.length === 0 ? (
            <p className="text-sm text-ink-soft">No pastoral notes yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {notes.map((note) => (
                <li key={note.id} className="rounded-md border border-ink/10 p-3">
                  <p className="text-sm text-ink">{note.content}</p>
                  <p className="mt-1 text-xs text-ink-faint">
                    {note.author.firstName} {note.author.lastName} · {formatDate(note.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Activity Log</h2>
        </CardHeader>
        <CardBody>
          {activityLog.length === 0 ? (
            <p className="text-sm text-ink-soft">
              No recorded activity yet. <Badge tone="neutral">Coming soon</Badge> — most admin actions don&apos;t write to this
              log yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {activityLog.map((entry) => (
                <li key={entry.id} className="text-sm text-ink-soft">
                  {entry.action} · {formatDate(entry.createdAt)}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      {superAdmin && <EmailCopies key={person.id} personId={person.id} initial={(person as unknown as { copyEmailsTo?: string[] }).copyEmailsTo ?? []} />}

      {superAdmin && <MergeDuplicate person={person as unknown as Parameters<typeof MergeDuplicate>[0]['person']} onMerged={load} />}

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-red-700">Danger Zone</h2>
        </CardHeader>
        <CardBody className="flex items-center justify-between">
          <p className="text-sm text-ink-soft">
            Anonymize this person&apos;s personal data (GDPR right-to-erasure). Records like giving history are kept for
            compliance but stripped of identity.
          </p>
          <Button intent="danger" onClick={handleAnonymize}>
            Anonymize
          </Button>
        </CardBody>
      </Card>
    </Container>
  );
}
