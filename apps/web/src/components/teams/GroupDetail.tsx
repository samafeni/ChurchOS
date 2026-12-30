'use client';

import { useConfirm } from '@/components/ui/ConfirmDialog';
import Link from 'next/link';
import { useMinistryNames, kindName, KIND_PATH } from '@/lib/ministry-names';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Mail, Phone, Users, CalendarCheck, Send, Plus, Trash2, Pencil } from 'lucide-react';
import { Card, CardHeader, CardBody, Input, Textarea, Button, Avatar, Badge, Spinner } from '@/components/ui';

type Fetch = <T>(path: string, init?: RequestInit) => Promise<T>;

interface PersonRef {
  id: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
}
interface Member extends PersonRef {
  isHod: boolean;
  unitId: string | null;
  isUnitLeader: boolean;
  autoPlaced: boolean;
  email?: string | null;
  phone?: string | null;
  isMinor?: boolean;
}
interface Unit {
  id: string;
  name: string;
  leaders: PersonRef[];
  memberCount: number;
}
export interface GroupView {
  id: string;
  name: string;
  kind: 'DEPARTMENT' | 'FELLOWSHIP' | 'COMMUNITY';
  autoRule: 'MEN' | 'WOMEN' | 'YOUTH' | null;
  description: string | null;
  headLabel: string;
  isHod: boolean;
  handoverUntil: string | null;
  hod: PersonRef | null;
  ministersInCharge: PersonRef[];
  smsEnabled?: boolean;
  isSuperAdmin?: boolean;
  canEditGroup?: boolean;
  leaderNeedsApproval?: boolean;
  headTitle?: string | null;
  meetingLink?: string | null;
  takesAttendance?: boolean;
  rule?: { ruleGender: string | null; ruleMarital: string[]; ruleMinAge: number | null; ruleMaxAge: number | null } | null;
  positions?: { id: string; name: string; holders: PersonRef[] }[];
  requests?: { id: string; kind: 'HOD' | 'UNIT_LEADER'; person: PersonRef | null; requestedBy: PersonRef | null; unit: string | null; createdAt: string; canDecide: boolean }[];
  meetings?: { id: string; title: string; unit: string | null; unitId: string | null; startsAt: string; endsAt: string; link: string; mine: boolean }[];
  isOverseer: boolean;
  canAssignMinister: boolean;
  activity: { id: string; summary: string; createdAt: string }[];
  canManage: boolean;
  canAppointHead: boolean;
  ledUnitId: string | null;
  myUnitId: string | null;
  units: Unit[];
  members: Member[];
}

const ukDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
const londonToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });

export function GroupDetail({ id, send, adminBack }: { id: string; send: Fetch; adminBack?: boolean }) {
  const names = useMinistryNames();
  const [g, setG] = useState<GroupView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attUnit, setAttUnit] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setG(await send<GroupView>(`/ministry-teams/${id}`));
    } catch {
      setError('This group could not be opened.');
    }
  }, [send, id]);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <p className="text-ink-soft">{error}</p>;
  if (!g) return <div className="flex justify-center py-24"><Spinner label="Loading" /></div>;

  const ledUnit = g.units.find((u) => u.id === g.ledUnitId) ?? null;
  const myUnit = g.units.find((u) => u.id === g.myUnitId) ?? null;
  const unitLeader = (unitId: string) => g.canManage || g.ledUnitId === unitId;

  return (
    <div className="flex flex-col gap-6">
      {adminBack && <Link href={KIND_PATH[g.kind]} className="-mb-2 text-sm text-ink-soft underline">← {kindName(names, g.kind)}</Link>}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-semibold text-ink">{g.name}</h1>
          <Badge tone="navy">{kindName(names, g.kind)}</Badge>
          {g.isOverseer && <Badge tone="gold">You&apos;re {names.minister}</Badge>}
          {g.isHod && <Badge tone="gold">You&apos;re the {g.headLabel}</Badge>}
          {ledUnit && <Badge tone="green">You lead {ledUnit.name}</Badge>}
          {!ledUnit && myUnit && <Badge>Your unit: {myUnit.name}</Badge>}
          {g.handoverUntil && <Badge tone="gold">Handover: view-only until {ukDate(g.handoverUntil)}</Badge>}
        </div>
        {g.description && <p className="mt-1 text-[15px] text-ink-soft">{g.description}</p>}
        <p className="mt-2 text-[15px] text-ink-soft">{g.members.length} member{g.members.length === 1 ? '' : 's'}</p>
        {g.autoRule && (
          <p className="mt-1 text-sm text-ink-soft">
            People are placed here automatically by this fellowship's rule (male/female, marital status, age), if they have their own account. You can still add or remove people; anyone removed stays out.
          </p>
        )}
      </div>

      <LeadershipCard g={g} send={send} reload={load} />

      {g.canEditGroup && <GroupSettingsCard g={g} send={send} reload={load} />}

      {!!g.requests?.length && <RequestsCard g={g} send={send} reload={load} />}


      {(g.canEditGroup || !!g.positions?.length) && <PositionsCard g={g} send={send} reload={load} />}

      <MeetingsCard g={g} send={send} reload={load} />

      {(g.canManage || ledUnit) && <MessageCard g={g} send={send} />}

      <UnitsCard g={g} send={send} reload={load} onAttendance={setAttUnit} canTake={unitLeader} />

      {attUnit && <AttendanceCard teamId={g.id} unitId={attUnit} send={send} onClose={() => setAttUnit(null)} />}

      <MembersCard g={g} send={send} reload={load} />

      {g.canManage && <ActivityCard g={g} />}
    </div>
  );
}

function MessageCard({ g, send }: { g: GroupView; send: Fetch }) {
  const options = g.canManage
    ? [{ value: '', label: `Everyone in ${g.name}` }, ...g.units.map((u) => ({ value: u.id, label: `${u.name} unit` }))]
    : g.units.filter((u) => u.id === g.ledUnitId).map((u) => ({ value: u.id, label: `${u.name} unit` }));
  const [to, setTo] = useState(options[0]?.value ?? '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [text, setText] = useState(false);
  const [state, setState] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!subject.trim() || !body.trim()) return setState('Please write a subject and a message.');
    if (!confirm(`Send this to ${options.find((o) => o.value === to)?.label}?`)) return;
    setBusy(true);
    try {
      const r = await send<{ sent: number }>(`/ministry-teams/${g.id}/message`, { method: 'POST', body: JSON.stringify({ subject, body, unitId: to || undefined, sms: text }) });
      setState(`Sent to ${r.sent} ${r.sent === 1 ? 'person' : 'people'} by email and portal message${text ? ', and as a text to those with a mobile' : ''}.`);
      setSubject('');
      setBody('');
    } catch {
      setState('Not sent. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Send className="h-5 w-5" /> Send a message</h2>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        {options.length > 1 && (
          <label className="flex flex-col gap-1 text-[15px] text-ink">
            To
            <select value={to} onChange={(e) => setTo(e.target.value)} className="h-11 rounded-md border border-ink/15 bg-white px-3">
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        )}
        {options.length === 1 && <p className="text-[15px] text-ink-soft">To: {options[0].label}</p>}
        <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} />
        <Textarea label="Message" rows={4} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} />
        {g.smsEnabled && (
          <label className="flex items-start gap-3 text-[15px] text-ink">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={text} onChange={(e) => setText(e.target.checked)} />
            <span>
              Also send as a text
              <span className="block text-sm text-ink-soft">Keep it short: texts are cut at about 250 characters. Each text costs the church a few pence.</span>
            </span>
          </label>
        )}
        {state && <p className="text-[15px] text-ink-soft" role="status">{state}</p>}
        <div><Button onClick={submit} disabled={busy}>{busy ? 'Sending…' : 'Send'}</Button></div>
      </CardBody>
    </Card>
  );
}

function UnitsCard({ g, send, reload, onAttendance, canTake }: { g: GroupView; send: Fetch; reload: () => Promise<void>; onAttendance: (id: string) => void; canTake: (id: string) => boolean }) {
  const ask = useConfirm();
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);

  async function add() {
    setErr(null);
    if (!name.trim()) return;
    try {
      await send(`/ministry-teams/${g.id}/units`, { method: 'POST', body: JSON.stringify({ name }) });
      setName('');
      await reload();
    } catch {
      setErr('Could not add the unit. Is the name already used?');
    }
  }
  async function rename(u: Unit) {
    const n = prompt('New name for this unit', u.name);
    if (!n?.trim() || n.trim() === u.name) return;
    await send(`/ministry-teams/${g.id}/units/${u.id}`, { method: 'PATCH', body: JSON.stringify({ name: n }) });
    await reload();
  }
  async function remove(u: Unit) {
    if (!(await ask({ title: `Delete the ${u.name} unit?`, impact: [`The unit, its unit leader role and its attendance records will be deleted.`, `Its members stay in ${g.name}, just without a unit.`], confirmLabel: 'Delete unit' }))) return;
    await send(`/ministry-teams/${g.id}/units/${u.id}`, { method: 'DELETE' });
    await reload();
  }

  if (!g.canManage && g.units.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><Users className="h-5 w-5" /> Units</h2>
        <p className="text-sm text-ink-soft">Each unit has its own leader. {g.canManage ? 'Put members in a unit from the list below.' : ''}</p>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        {g.units.length === 0 && <p className="text-[15px] text-ink-soft">No units yet.</p>}
        {g.units.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ink/10 p-3">
            <div>
              <p className="font-medium text-ink">{u.name}</p>
              <p className="text-sm text-ink-soft">
                {u.leaders.length ? `Leader: ${u.leaders.map((l) => `${l.firstName} ${l.lastName}`).join(', ')}` : 'No unit leader yet'} · {u.memberCount} member{u.memberCount === 1 ? '' : 's'}
              </p>
            </div>
            <div className="flex gap-2">
              {canTake(u.id) && (
                <Button size="sm" intent="secondary" onClick={() => onAttendance(u.id)}>
                  <CalendarCheck className="h-4 w-4" /> Attendance
                </Button>
              )}
              {g.canManage && (
                <>
                  <Button size="sm" intent="secondary" onClick={() => rename(u)} aria-label={`Rename ${u.name}`}><Pencil className="h-4 w-4" /></Button>
                  <Button size="sm" intent="secondary" onClick={() => remove(u)} aria-label={`Remove ${u.name}`}><Trash2 className="h-4 w-4" /></Button>
                </>
              )}
            </div>
          </div>
        ))}
        {g.canManage && (
          <div className="flex items-end gap-2 border-t border-ink/10 pt-3">
            <div className="flex-1"><Input label="New unit" placeholder="e.g. Singers, Ushering, Prayer" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /></div>
            <Button intent="secondary" onClick={add}><Plus className="h-4 w-4" /> Add unit</Button>
          </div>
        )}
        {err && <p className="text-sm text-red-700">{err}</p>}
      </CardBody>
    </Card>
  );
}

interface AttendanceData {
  unit: { id: string; name: string };
  members: (PersonRef & { isUnitLeader: boolean })[];
  records: { date: string; present: number; memberCount: number; presentIds: string[] }[];
}

function AttendanceCard({ teamId, unitId, send, onClose }: { teamId: string; unitId: string; send: Fetch; onClose: () => void }) {
  const [data, setData] = useState<AttendanceData | null>(null);
  const [date, setDate] = useState(londonToday());
  const [present, setPresent] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setData(await send<AttendanceData>(`/ministry-teams/${teamId}/units/${unitId}/attendance`));
  }, [send, teamId, unitId]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    const rec = data?.records.find((r) => r.date === date);
    setPresent(new Set(rec?.presentIds ?? []));
  }, [data, date]);

  async function save() {
    try {
      const r = await send<{ present: number; memberCount: number }>(`/ministry-teams/${teamId}/units/${unitId}/attendance`, {
        method: 'POST',
        body: JSON.stringify({ date, presentIds: [...present] }),
      });
      setMsg(`Saved: ${r.present} of ${r.memberCount} present on ${ukDate(date)}.`);
      await load();
    } catch {
      setMsg('Not saved. Please check the date and try again.');
    }
  }

  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-ink">Attendance{data ? `: ${data.unit.name}` : ''}</h2>
        <Button size="sm" intent="secondary" onClick={onClose}>Close</Button>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        {!data ? <Spinner label="Loading" /> : (
          <>
            <Input type="date" label="Date" value={date} max={londonToday()} onChange={(e) => setDate(e.target.value)} />
            {data.members.length === 0 ? <p className="text-ink-soft">No one is in this unit yet.</p> : (
              <ul className="flex flex-col gap-1">
                {data.members.map((m) => (
                  <li key={m.id}>
                    <label className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-ivory">
                      <input
                        type="checkbox"
                        className="h-5 w-5"
                        checked={present.has(m.id)}
                        onChange={(e) => setPresent((s) => { const n = new Set(s); if (e.target.checked) n.add(m.id); else n.delete(m.id); return n; })}
                      />
                      <span className="text-[15px] text-ink">{m.firstName} {m.lastName}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-center gap-3">
              <Button onClick={save} disabled={!data.members.length}>Save attendance</Button>
              <span className="text-sm text-ink-soft">{present.size} of {data.members.length} ticked</span>
            </div>
            {msg && <p className="text-[15px] text-ink-soft" role="status">{msg}</p>}
            {data.records.length > 0 && (
              <div className="border-t border-ink/10 pt-3">
                <p className="mb-1 text-sm font-medium text-ink">Recent</p>
                <ul className="text-sm text-ink-soft">
                  {data.records.map((r) => <li key={r.date}>{ukDate(r.date)}: {r.present} of {r.memberCount}</li>)}
                </ul>
              </div>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
}

function MembersCard({ g, send, reload }: { g: GroupView; send: Fetch; reload: () => Promise<void> }) {
  const names = useMinistryNames();
  const ask = useConfirm();
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<(PersonRef & { memberNumber: string | null })[] | null>(null);

  const shown = useMemo(() => {
    const f = filter.trim().toLowerCase();
    const list = f ? g.members.filter((m) => `${m.firstName} ${m.lastName}`.toLowerCase().includes(f)) : g.members;
    return [...list].sort((a, b) => Number(b.isHod) - Number(a.isHod) || Number(b.isUnitLeader) - Number(a.isUnitLeader) || a.firstName.localeCompare(b.firstName));
  }, [g.members, filter]);

  async function search() {
    if (q.trim().length < 2) return;
    setFound(await send(`/ministry-teams/${g.id}/candidates?q=${encodeURIComponent(q)}`));
  }
  async function add(personId: string) {
    await send(`/ministry-teams/${g.id}/members`, { method: 'POST', body: JSON.stringify({ personId }) });
    setFound((f) => f?.filter((p) => p.id !== personId) ?? null);
    await reload();
  }
  async function remove(m: Member) {
    const note = g.autoRule ? ' They will not be added back automatically.' : '';
    if (!(await ask({ title: `Remove ${m.firstName} ${m.lastName} from ${g.name}?`, impact: [`They lose access to this group's page, messages and meetings, and any unit or position they hold here.${note}`], confirmLabel: 'Remove member' }))) return;
    await send(`/ministry-teams/${g.id}/members/${m.id}`, { method: 'DELETE' });
    await reload();
  }
  const [note, setNote] = useState<string | null>(null);
  const [writeTo, setWriteTo] = useState<Member | null>(null);
  async function place(m: Member, body: { unitId?: string | null; isUnitLeader?: boolean }) {
    const r = await send<{ pending?: boolean }>(`/ministry-teams/${g.id}/members/${m.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    setNote(r?.pending ? `${m.firstName} ${m.lastName} has been put forward as unit leader. It takes effect once the ${names.minister} or the Pastor in Charge approves.` : null);
    await reload();
  }
  async function makeMinister(m: Member) {
    if (!(await ask({ title: `Make ${m.firstName} ${m.lastName} ${names.minister} of ${g.name}?`, impact: 'They will oversee the group, approve its appointments and see its activity. Any current Minister in Charge stays too.', confirmLabel: `Make ${names.minister}` }))) return;
    await send(`/ministry-teams/${g.id}/overseers`, { method: 'POST', body: JSON.stringify({ personId: m.id }) });
    setNote(`${m.firstName} ${m.lastName} is now ${names.minister} of ${g.name}.`);
    await reload();
  }
  async function makeHead(m: Member) {
    if (!(await ask({
      title: `Make ${m.firstName} ${m.lastName} the ${g.headLabel}?`,
      impact: 'The current one keeps view-only access for 7 days.',
      confirmLabel: `Make ${g.headLabel}`,
    }))) return;
    const r = await send<{ pending?: boolean }>(`/ministry-teams/${g.id}/hod`, { method: 'POST', body: JSON.stringify({ personId: m.id }) });
    setNote(r?.pending ? `${m.firstName} ${m.lastName} is waiting for approval as ${g.headLabel}.` : `${m.firstName} ${m.lastName} is now ${g.headLabel}.`);
    await reload();
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">Members ({g.members.length})</h2>
        {g.canManage && <p className="text-sm text-ink-soft">Contact details are shown to you as {g.isHod ? g.headLabel.toLowerCase() : 'a church admin'}. Please use them only for church purposes.</p>}
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        {note && <p className="rounded-md bg-gold-50 px-3 py-2 text-[15px] text-ink" role="status">{note}</p>}
        {writeTo && <MessageOne g={g} member={writeTo} send={send} onClose={() => setWriteTo(null)} />}
        {g.canManage && g.members.some((m) => m.isMinor) && (
          <p className="text-sm text-ink-soft">Under-18s: contact details are hidden and one-to-one messages are off. Group messages and meeting invites go to their parents or guardians too.</p>
        )}
        {g.members.length > 8 && <Input label="Find in this list" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Type a name" />}
        {shown.length === 0 && <p className="text-[15px] text-ink-soft">{g.members.length ? 'No one matches.' : 'No members yet.'}</p>}
        <ul className="flex flex-col gap-2">
          {shown.map((m) => {
            const unit = g.units.find((u) => u.id === m.unitId);
            return (
              <li key={m.id} className="flex flex-col gap-2 rounded-md border border-ink/10 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <Avatar firstName={m.firstName} lastName={m.lastName} photoUrl={m.photoUrl} size="sm" />
                  <div>
                    <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                      {m.firstName} {m.lastName}
                      {m.isHod && <Badge tone="navy">{g.headLabel}</Badge>}
                      {m.isUnitLeader && unit && <Badge tone="green">{unit.name} leader</Badge>}
                      {g.positions?.filter((p) => p.holders.some((h) => h.id === m.id)).map((p) => <Badge key={p.id} tone="gold">{p.name}</Badge>)}
                      {m.isMinor && <Badge>Under 18</Badge>}
                      {!m.isUnitLeader && unit && !g.canManage && <Badge>{unit.name}</Badge>}
                    </p>
                    {(m.phone || m.email) && (
                      <p className="flex flex-wrap gap-3 text-sm text-ink-soft">
                        {m.phone && <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 underline"><Phone className="h-3.5 w-3.5" />{m.phone}</a>}
                        {m.email && <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1 underline"><Mail className="h-3.5 w-3.5" />{m.email}</a>}
                      </p>
                    )}
                  </div>
                </div>
                {g.canManage && (
                  <div className="flex flex-wrap items-center gap-2">
                    {g.units.length > 0 && (
                      <select
                        aria-label={`Unit for ${m.firstName}`}
                        value={m.unitId ?? ''}
                        onChange={(e) => place(m, { unitId: e.target.value || null })}
                        className="h-9 rounded-md border border-ink/15 bg-white px-2 text-sm"
                      >
                        <option value="">No unit</option>
                        {g.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </select>
                    )}
                    <MakeMenu
                      m={m}
                      g={g}
                      unitName={unit?.name ?? null}
                      onHead={() => makeHead(m)}
                      onMinister={() => makeMinister(m)}
                      onLeader={(lead) => place(m, { isUnitLeader: lead })}
                    />
                    {!m.isMinor && <Button size="sm" intent="secondary" onClick={() => setWriteTo(m)}>Message</Button>}
                    <Button size="sm" intent="secondary" onClick={() => remove(m)}>Remove</Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {g.canManage && (
          <div className="flex flex-col gap-2 border-t border-ink/10 pt-4">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input label="Add someone" placeholder="Name or member number" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} />
              </div>
              <Button intent="secondary" onClick={search}>Search</Button>
            </div>
            {found && found.length === 0 && <p className="text-sm text-ink-soft">No one found who isn&apos;t already in {g.name}.</p>}
            {found?.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-md border border-ink/10 p-2">
                <span className="text-[15px] text-ink">{p.firstName} {p.lastName}{p.memberNumber ? ` · ${p.memberNumber}` : ''}</span>
                <Button size="sm" onClick={() => add(p.id)}>Add</Button>
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

// Who leads the group, at the top of the page (laid out as on Carlisle).
// Only a Super Admin changes the head or the Minister in Charge. The head can
// be chosen from the group or found anywhere in the church (they're added to
// the group); under-18s can't be appointed.
function LeadershipCard({ g, send, reload }: { g: GroupView; send: Fetch; reload: () => Promise<void> }) {
  const ask = useConfirm();
  const [editing, setEditing] = useState<'head' | 'minister' | null>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<(PersonRef & { memberNumber: string | null })[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const names = useMinistryNames();
  const kind = kindName(names, g.kind).toLowerCase();
  const headChoices = g.members.filter((m) => !m.isHod && !m.isMinor).sort((a, b) => a.firstName.localeCompare(b.firstName));

  const close = () => { setEditing(null); setQ(''); setFound(null); setError(null); };
  const open = (what: 'head' | 'minister') => { setEditing(what); setQ(''); setFound(null); setError(null); };
  async function search() {
    if (q.trim().length < 2) return;
    const skip = new Set(editing === 'minister' ? g.ministersInCharge.map((p) => p.id) : g.hod ? [g.hod.id] : []);
    const r = await send<(PersonRef & { memberNumber: string | null })[]>(`/ministry-teams/${g.id}/candidates?all=1&q=${encodeURIComponent(q)}`);
    setFound(r.filter((p) => !skip.has(p.id)));
  }
  async function addMinister(p: PersonRef) {
    if (!(await ask({ title: `Make ${p.firstName} ${p.lastName} ${names.minister} of ${g.name}?`, impact: `They will oversee the ${g.headLabel.toLowerCase()} and the whole ${kind}, and approve its unit leaders. They will be told.`, confirmLabel: `Make ${names.minister}` }))) return;
    await send(`/ministry-teams/${g.id}/overseers`, { method: 'POST', body: JSON.stringify({ personId: p.id }) });
    close();
    await reload();
  }
  async function removeMinister(p: PersonRef) {
    if (!(await ask({ title: `Remove ${p.firstName} ${p.lastName} as ${names.minister}?`, impact: `They will no longer oversee ${g.name}, approve its appointments or see its activity.`, confirmLabel: `Remove ${names.minister}` }))) return;
    await send(`/ministry-teams/${g.id}/overseers/${p.id}`, { method: 'DELETE' });
    await reload();
  }
  async function makeHead(p: PersonRef) {
    const inGroup = g.members.some((m) => m.id === p.id);
    const impact = [
      ...(g.hod ? [`${g.hod.firstName} ${g.hod.lastName} stops being ${g.headLabel} and keeps view-only access for 7 days.`] : []),
      ...(inGroup ? [] : [`${p.firstName} will be added to ${g.name}.`]),
      `${p.firstName} can manage ${g.name} straight away and will be told.`,
    ];
    if (!(await ask({ title: `Make ${p.firstName} ${p.lastName} the ${g.headLabel}?`, impact, confirmLabel: `Make ${g.headLabel}` }))) return;
    try {
      await send(`/ministry-teams/${g.id}/hod`, { method: 'POST', body: JSON.stringify({ personId: p.id }) });
      close();
      await reload();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'That person could not be appointed.');
    }
  }

  const Person = ({ p }: { p: PersonRef }) => (
    <span className="flex items-center gap-2">
      <Avatar firstName={p.firstName} lastName={p.lastName} photoUrl={p.photoUrl} size="sm" />
      <span className="font-medium text-ink">{p.firstName} {p.lastName}</span>
    </span>
  );
  // A plain function (not a component) so the search box keeps focus while typing.
  const finder = (onPick: (p: PersonRef) => void, label: string) => (
    <>
      <div className="flex items-end gap-2">
        <div className="flex-1"><Input label="Find anyone in the church" placeholder="Name or member number" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} /></div>
        <Button intent="secondary" onClick={search}>Search</Button>
      </div>
      {found && found.length === 0 && <p className="text-sm text-ink-soft">No one found.</p>}
      {found?.map((p) => (
        <div key={p.id} className="flex items-center justify-between gap-2 rounded-md border border-ink/10 p-2">
          <span className="text-[15px] text-ink">{p.firstName} {p.lastName}{p.memberNumber ? ` · ${p.memberNumber}` : ''}</span>
          <Button size="sm" onClick={() => onPick(p)}>{label}</Button>
        </div>
      ))}
    </>
  );

  return (
    <Card id="leadership">
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">Leadership</h2>
        {g.isSuperAdmin ? (
          <p className="text-sm text-ink-soft">As a Super Admin you can change who leads this {kind}.</p>
        ) : (
          <p className="text-sm text-ink-soft">The {g.headLabel} and the {names.minister} are appointed by a Super Admin.</p>
        )}
      </CardHeader>
      <CardBody className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-md border border-ink/10 p-3">
          <p className="text-sm font-semibold text-ink-soft">{g.headLabel}</p>
          {g.hod ? <Person p={g.hod} /> : <p className="text-[15px] text-gold-700">Not appointed yet</p>}
          {g.canAppointHead && editing !== 'head' && (
            <Button size="sm" intent="secondary" className="self-start" onClick={() => open('head')}>{g.hod ? 'Change' : 'Appoint'}</Button>
          )}
          {editing === 'head' && (
            <div className="flex flex-col gap-2">
              {headChoices.length > 0 && (
                <select aria-label={`Choose the ${g.headLabel}`} defaultValue="" onChange={(e) => { const m = headChoices.find((x) => x.id === e.target.value); if (m) makeHead(m); }} className="h-10 rounded-md border border-ink/15 bg-white px-2 text-[15px]">
                  <option value="">Choose a member of {g.name}…</option>
                  {headChoices.map((m) => <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>)}
                </select>
              )}
              {headChoices.length > 0 && <p className="text-sm text-ink-soft">Or someone not in the {kind} yet:</p>}
              {finder(makeHead, 'Appoint')}
              {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
              <Button size="sm" intent="secondary" className="self-start" onClick={close}>Cancel</Button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 rounded-md border border-ink/10 p-3">
          <p className="text-sm font-semibold text-ink-soft">{names.minister}</p>
          {g.ministersInCharge.length === 0 && <p className="text-[15px] text-gold-700">Not assigned yet</p>}
          {g.ministersInCharge.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-2">
              <Person p={p} />
              {g.canAssignMinister && <Button size="sm" intent="secondary" onClick={() => removeMinister(p)}>Remove</Button>}
            </div>
          ))}
          {g.canAssignMinister && editing !== 'minister' && (
            <Button size="sm" intent="secondary" className="self-start" onClick={() => open('minister')}>{g.ministersInCharge.length ? 'Add another' : 'Assign'}</Button>
          )}
          {editing === 'minister' && (
            <div className="flex flex-col gap-2">
              {finder(addMinister, 'Assign')}
              <Button size="sm" intent="secondary" className="self-start" onClick={close}>Cancel</Button>
            </div>
          )}
          <p className="text-xs text-ink-soft">Oversees the {g.headLabel.toLowerCase()} and the whole {kind}, and reports to the pastoral team.</p>
        </div>
      </CardBody>
    </Card>
  );
}

function ActivityCard({ g }: { g: GroupView }) {
  const when = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">Recent activity</h2>
        <p className="text-sm text-ink-soft">Members added or removed, units, leaders, messages sent and attendance taken.</p>
      </CardHeader>
      <CardBody>
        {g.activity.length === 0 ? (
          <p className="text-[15px] text-ink-soft">Nothing yet. Changes from now on appear here.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-ink/10">
            {g.activity.map((a) => (
              <li key={a.id} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between sm:gap-4">
                <span className="text-[15px] text-ink">{a.summary}</span>
                <span className="shrink-0 text-sm text-ink-soft">{when(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

const MARITAL_LABELS: [string, string][] = [['SINGLE', 'Single'], ['MARRIED', 'Married'], ['WIDOWED', 'Widowed'], ['DIVORCED', 'Divorced'], ['SEPARATED', 'Separated']];
const selectCls = 'h-11 rounded-md border border-ink/15 bg-white px-3 text-[15px]';

function GroupSettingsCard({ g, send, reload }: { g: GroupView; send: Fetch; reload: () => Promise<void> }) {
  const names = useMinistryNames();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [marital, setMarital] = useState<string[]>(g.rule?.ruleMarital ?? []);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, unknown> = {
      name: f.get('name'),
      description: f.get('description') ?? '',
      headTitle: f.get('headTitle') ?? '',
      meetingLink: f.get('meetingLink') ?? '',
    };
    if (g.kind === 'DEPARTMENT') body.takesAttendance = f.get('takesAttendance') === 'on';
    if (!g.autoRule && f.get('kind')) body.kind = f.get('kind');
    if (g.rule) {
      body.ruleGender = f.get('ruleGender') || null;
      body.ruleMarital = marital;
      body.ruleMinAge = f.get('ruleMinAge') ? Number(f.get('ruleMinAge')) : null;
      body.ruleMaxAge = f.get('ruleMaxAge') ? Number(f.get('ruleMaxAge')) : null;
    }
    try {
      await send(`/ministry-teams/${g.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      if (g.rule) await send('/ministry-teams/fellowships/sync', { method: 'POST' });
      setMsg('Saved.');
      await reload();
    } catch {
      setMsg('Not saved. Please check the Teams link starts https:// and try again.');
    }
  }
  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">Group settings</h2>
          <p className="text-sm text-ink-soft">Name, title of the head, Teams link{g.rule ? ' and who is placed here automatically' : ''}. Super Admins only.</p>
        </div>
        <Button size="sm" intent="secondary" onClick={() => setOpen((o) => !o)}>{open ? 'Close' : 'Edit'}</Button>
      </CardHeader>
      {open && (
        <CardBody>
          <form onSubmit={save} className="flex flex-col gap-4">
            <Input name="name" label="Name" defaultValue={g.name} required />
            <Input name="description" label="Short description" defaultValue={g.description ?? ''} />
            <Input name="headTitle" label="What the head is called" placeholder={g.kind === 'FELLOWSHIP' ? 'e.g. President, Leader' : g.headLabel} defaultValue={g.headTitle ?? ''} />
            {!g.autoRule && (
              <label className="flex flex-col gap-1 text-[15px] text-ink">
                Listed under
                <select name="kind" defaultValue={g.kind} className={selectCls}>
                  <option value="DEPARTMENT">{names.department}</option>
                  <option value="FELLOWSHIP">{names.fellowship}</option>
                  <option value="COMMUNITY">{names.community}</option>
                </select>
              </label>
            )}
            {g.kind === 'DEPARTMENT' && (
              <label className="flex items-start gap-2 text-[15px] text-ink">
                <input type="checkbox" name="takesAttendance" defaultChecked={Boolean(g.takesAttendance)} className="mt-1 h-4 w-4" />
                <span>Takes the attendance head count <span className="block text-sm text-ink-soft">Its members see the Attendance tab (e.g. Ushers, Protocol).</span></span>
              </label>
            )}
            <Input name="meetingLink" label="This group's Teams link (leave empty to use the church link)" placeholder="https://teams.microsoft.com/…" defaultValue={g.meetingLink ?? ''} />
            {g.rule && (
              <fieldset className="flex flex-col gap-3 rounded-md border border-ink/10 p-3">
                <legend className="px-1 text-[15px] font-medium text-ink">Placed here automatically</legend>
                <label className="flex flex-col gap-1 text-[15px] text-ink">
                  Male or female
                  <select name="ruleGender" defaultValue={g.rule.ruleGender ?? ''} className={selectCls}>
                    <option value="">Anyone</option>
                    <option value="MALE">Men</option>
                    <option value="FEMALE">Women</option>
                  </select>
                </label>
                <div>
                  <p className="text-[15px] text-ink">Marital status (none ticked = anyone)</p>
                  <div className="mt-1 flex flex-wrap gap-3">
                    {MARITAL_LABELS.map(([v, l]) => (
                      <label key={v} className="flex items-center gap-2 text-[15px] text-ink">
                        <input type="checkbox" className="h-4 w-4" checked={marital.includes(v)} onChange={(e) => setMarital((m) => (e.target.checked ? [...m, v] : m.filter((x) => x !== v)))} />
                        {l}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Input name="ruleMinAge" type="number" label="From age" min={0} max={120} defaultValue={g.rule.ruleMinAge ?? ''} />
                  <Input name="ruleMaxAge" type="number" label="Up to age" min={0} max={120} defaultValue={g.rule.ruleMaxAge ?? ''} />
                </div>
                <p className="text-sm text-ink-soft">People missing a detail this rule needs are left out until it's filled in. People added by hand stay.</p>
              </fieldset>
            )}
            {msg && <p className="text-[15px] text-ink-soft" role="status">{msg}</p>}
            <div><Button type="submit">Save settings</Button></div>
          </form>
        </CardBody>
      )}
    </Card>
  );
}

function RequestsCard({ g, send, reload }: { g: GroupView; send: Fetch; reload: () => Promise<void> }) {
  const names = useMinistryNames();
  async function decide(id: string, ok: boolean) {
    await send(`/ministry-teams/${g.id}/requests/${id}/${ok ? 'approve' : 'decline'}`, { method: 'POST' });
    await reload();
  }
  return (
    <Card className="border-gold-300">
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">Waiting for approval</h2>
      </CardHeader>
      <CardBody className="flex flex-col gap-2">
        {g.requests!.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ink/10 p-3">
            <p className="text-[15px] text-ink">
              <strong>{r.person ? `${r.person.firstName} ${r.person.lastName}` : 'Someone'}</strong> as {r.kind === 'HOD' ? g.headLabel : `leader of ${r.unit}`}
              <span className="block text-sm text-ink-soft">Put forward by {r.requestedBy ? `${r.requestedBy.firstName} ${r.requestedBy.lastName}` : 'a leader'} on {ukDate(r.createdAt)}</span>
            </p>
            {r.canDecide ? (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => decide(r.id, true)}>Approve</Button>
                <Button size="sm" intent="secondary" onClick={() => decide(r.id, false)}>Decline</Button>
              </div>
            ) : (
              <Badge tone="gold">{r.kind === 'HOD' ? 'With a Super Admin' : `With the ${names.minister}`}</Badge>
            )}
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

function PositionsCard({ g, send, reload }: { g: GroupView; send: Fetch; reload: () => Promise<void> }) {
  const ask = useConfirm();
  const [name, setName] = useState('');
  const edit = !!g.canEditGroup;
  async function add() {
    if (!name.trim()) return;
    await send(`/ministry-teams/${g.id}/positions`, { method: 'POST', body: JSON.stringify({ name }) });
    setName('');
    await reload();
  }
  async function rename(id: string, old: string) {
    const n = prompt('New name for this position', old);
    if (!n?.trim() || n.trim() === old) return;
    await send(`/ministry-teams/${g.id}/positions/${id}`, { method: 'PATCH', body: JSON.stringify({ name: n }) });
    await reload();
  }
  async function remove(id: string, n: string) {
    if (!(await ask({ title: `Delete the position ${n}?`, impact: 'The position is deleted and everyone holding it loses that title in this group.', confirmLabel: 'Delete position' }))) return;
    await send(`/ministry-teams/${g.id}/positions/${id}`, { method: 'DELETE' });
    await reload();
  }
  async function hold(positionId: string, personId: string, holds: boolean) {
    if (!personId) return;
    await send(`/ministry-teams/${g.id}/positions/${positionId}/holders`, { method: 'POST', body: JSON.stringify({ personId, holds }) });
    await reload();
  }
  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">Positions</h2>
        <p className="text-sm text-ink-soft">For example Secretary or Treasurer.{edit ? ' Set by Super Admins.' : ''}</p>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        {!g.positions?.length && <p className="text-[15px] text-ink-soft">No positions yet.</p>}
        {g.positions?.map((p) => (
          <div key={p.id} className="flex flex-col gap-2 rounded-md border border-ink/10 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium text-ink">{p.name}</p>
              {edit && (
                <div className="flex gap-2">
                  <Button size="sm" intent="secondary" onClick={() => rename(p.id, p.name)} aria-label={`Rename ${p.name}`}><Pencil className="h-4 w-4" /></Button>
                  <Button size="sm" intent="secondary" onClick={() => remove(p.id, p.name)} aria-label={`Remove ${p.name}`}><Trash2 className="h-4 w-4" /></Button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {p.holders.length === 0 && <span className="text-sm text-ink-soft">Nobody yet</span>}
              {p.holders.map((h) => (
                <span key={h.id} className="inline-flex items-center gap-2 rounded-full bg-ivory px-3 py-1 text-sm text-ink">
                  {h.firstName} {h.lastName}
                  {edit && <button type="button" className="text-ink-soft hover:text-red-700" aria-label={`Remove ${h.firstName}`} onClick={() => hold(p.id, h.id, false)}>×</button>}
                </span>
              ))}
              {edit && (
                <select aria-label={`Assign ${p.name}`} value="" onChange={(e) => hold(p.id, e.target.value, true)} className="h-9 rounded-md border border-ink/15 bg-white px-2 text-sm">
                  <option value="">Assign someone…</option>
                  {g.members.filter((m) => !p.holders.some((h) => h.id === m.id)).map((m) => (
                    <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>
                  ))}
                </select>
              )}
            </div>
          </div>
        ))}
        {edit && (
          <div className="flex items-end gap-2 border-t border-ink/10 pt-3">
            <div className="flex-1"><Input label="New position" placeholder="e.g. Secretary" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /></div>
            <Button intent="secondary" onClick={add}><Plus className="h-4 w-4" /> Add</Button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function MeetingsCard({ g, send, reload }: { g: GroupView; send: Fetch; reload: () => Promise<void> }) {
  const ask = useConfirm();
  const canBookAll = g.canManage;
  const units = canBookAll ? g.units : g.units.filter((u) => u.id === g.ledUnitId);
  const canBook = canBookAll || !!g.ledUnitId;
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });

  async function book(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    const f = new FormData(e.currentTarget);
    const body = {
      title: f.get('title'),
      unitId: (f.get('unitId') as string) || undefined,
      date: f.get('date'),
      start: f.get('start'),
      minutes: Number(f.get('minutes') || 60),
    };
    try {
      const check = await send<{ clashes: { title: string; group: string; startsAt: string; endsAt: string }[] }>(`/ministry-teams/${g.id}/meetings/check`, { method: 'POST', body: JSON.stringify(body) });
      if (check.clashes.length) {
        const list = check.clashes.map((c) => `• ${c.title} for ${c.group}, ${fmt(c.startsAt)}–${time(c.endsAt)}`).join('\n');
        if (!window.confirm(`This Teams link is already booked at that time:\n\n${list}\n\nEveryone shares one link, so both groups would be in the same meeting. Book anyway?`)) return;
      }
      const r = await send<{ invited: number }>(`/ministry-teams/${g.id}/meetings`, { method: 'POST', body: JSON.stringify(body) });
      setMsg(`Booked. Invitations sent to ${r.invited} ${r.invited === 1 ? 'person' : 'people'}.`);
      setOpen(false);
      await reload();
    } catch {
      setMsg('Not booked. Please check the date and time.');
    }
  }
  async function cancel(id: string, title: string) {
    if (!(await ask({ title: `Cancel "${title}"?`, impact: 'The meeting is removed and everyone invited (and guardians of under-18s) will be told it is cancelled.', confirmLabel: 'Cancel meeting' }))) return;
    await send(`/ministry-teams/${g.id}/meetings/${id}`, { method: 'DELETE' });
    await reload();
  }
  if (!canBook && !g.meetings?.length) return null;
  return (
    <Card>
      <CardHeader className="flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink"><CalendarCheck className="h-5 w-5" /> Online meetings</h2>
          <p className="text-sm text-ink-soft">On Microsoft Teams{g.meetingLink ? ' (this group’s own link)' : ' (the church link)'}.</p>
        </div>
        {canBook && <Button size="sm" onClick={() => setOpen((o) => !o)}>{open ? 'Close' : 'Set up a meeting'}</Button>}
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        {open && (
          <form onSubmit={book} className="flex flex-col gap-3 rounded-md border border-ink/10 p-3">
            <Input name="title" label="Title" placeholder="e.g. Rehearsal, Planning meeting" required />
            {(units.length > 0 || canBookAll) && (
              <label className="flex flex-col gap-1 text-[15px] text-ink">
                Who is it for?
                <select name="unitId" className={selectCls} defaultValue={canBookAll ? '' : g.ledUnitId ?? ''}>
                  {canBookAll && <option value="">Everyone in {g.name}</option>}
                  {units.map((u) => <option key={u.id} value={u.id}>{u.name} unit</option>)}
                </select>
              </label>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input name="date" type="date" label="Date" min={londonToday()} required />
              <Input name="start" type="time" label="Start (UK time)" required />
              <label className="flex flex-col gap-1 text-[15px] text-ink">
                Length
                <select name="minutes" className={selectCls} defaultValue="60">
                  {[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`.replace('1.5 hours', '1½ hours')}</option>)}
                </select>
              </label>
            </div>
            <div><Button type="submit">Book and send invitations</Button></div>
          </form>
        )}
        {msg && <p className="text-[15px] text-ink-soft" role="status">{msg}</p>}
        {!g.meetings?.length ? (
          <p className="text-[15px] text-ink-soft">No meetings booked.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {g.meetings.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-ink/10 p-3">
                <div>
                  <p className="font-medium text-ink">{m.title}{m.unit ? ` · ${m.unit}` : ''}</p>
                  <p className="text-sm text-ink-soft">{fmt(m.startsAt)}–{time(m.endsAt)}</p>
                </div>
                <div className="flex gap-2">
                  <a href={m.link} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-full bg-navy px-4 text-sm font-semibold text-white">Join</a>
                  {(g.canManage || m.mine) && <Button size="sm" intent="secondary" onClick={() => cancel(m.id, m.title)}>Cancel</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}

function MessageOne({ g, member, send, onClose }: { g: GroupView; member: Member; send: Fetch; onClose: () => void }) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [text, setText] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function submit() {
    if (!subject.trim() || !body.trim()) return setMsg('Please write a subject and a message.');
    try {
      await send(`/ministry-teams/${g.id}/members/${member.id}/message`, { method: 'POST', body: JSON.stringify({ subject, body, sms: text }) });
      setMsg(`Sent to ${member.firstName} by email and portal message${text ? ' and text' : ''}.`);
      setSubject('');
      setBody('');
    } catch {
      setMsg('Not sent. Please try again.');
    }
  }
  return (
    <div className="flex flex-col gap-3 rounded-md border border-navy-200 bg-navy-50 p-3">
      <div className="flex items-center justify-between">
        <p className="font-medium text-ink">Message {member.firstName} {member.lastName}</p>
        <Button size="sm" intent="secondary" onClick={onClose}>Close</Button>
      </div>
      <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} />
      <Textarea label="Message" rows={4} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} />
      {g.smsEnabled && member.phone && (
        <label className="flex items-center gap-2 text-[15px] text-ink">
          <input type="checkbox" className="h-4 w-4" checked={text} onChange={(e) => setText(e.target.checked)} /> Also send as a text
        </label>
      )}
      {msg && <p className="text-[15px] text-ink-soft" role="status">{msg}</p>}
      <div><Button onClick={submit}><Send className="h-4 w-4" /> Send</Button></div>
    </div>
  );
}

// One "Make…" menu per member, offering only what the viewer may do:
// Head/HOD and Minister in Charge (Super Admins only) and unit leader
// (anyone who manages the group; needs approval unless a Super Admin or the
// Minister in Charge does it).
function MakeMenu({ m, g, unitName, onHead, onMinister, onLeader }: {
  m: Member;
  g: GroupView;
  unitName: string | null;
  onHead: () => void;
  onMinister: () => void;
  onLeader: (lead: boolean) => void;
}) {
  const names = useMinistryNames();
  const isMic = g.ministersInCharge.some((p) => p.id === m.id);
  const options: { value: string; label: string }[] = [];
  if (g.canAppointHead && !m.isHod && !m.isMinor) options.push({ value: 'head', label: g.headTitle || (g.kind === 'FELLOWSHIP' ? 'Head' : 'HOD') });
  if (g.canAssignMinister && !isMic && !m.isMinor) options.push({ value: 'mic', label: names.minister });
  if (g.canManage && m.unitId && !m.isUnitLeader) options.push({ value: 'lead', label: `Leader of ${unitName ?? 'their unit'}${g.leaderNeedsApproval ? ' (needs approval)' : ''}` });
  if (g.canManage && m.unitId && m.isUnitLeader) options.push({ value: 'unlead', label: `No longer leader of ${unitName ?? 'their unit'}` });
  if (!options.length) return null;
  return (
    <select
      aria-label={`Make ${m.firstName} ${m.lastName}…`}
      value=""
      onChange={(e) => {
        const v = e.target.value;
        if (v === 'head') onHead();
        else if (v === 'mic') onMinister();
        else if (v === 'lead') onLeader(true);
        else if (v === 'unlead') onLeader(false);
      }}
      className="h-9 rounded-md border border-ink/15 bg-white px-2 text-sm"
    >
      <option value="">Make…</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
