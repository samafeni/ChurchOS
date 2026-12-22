'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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
  kind: 'DEPARTMENT' | 'FELLOWSHIP';
  autoRule: 'MEN' | 'WOMEN' | 'YOUTH' | null;
  description: string | null;
  headLabel: string;
  isHod: boolean;
  handoverUntil: string | null;
  hod: PersonRef | null;
  ministersInCharge: PersonRef[];
  smsEnabled?: boolean;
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

export function GroupDetail({ id, send }: { id: string; send: Fetch }) {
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
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-semibold text-ink">{g.name}</h1>
          <Badge tone="navy">{g.kind === 'FELLOWSHIP' ? 'Fellowship' : 'Department'}</Badge>
          {g.isOverseer && <Badge tone="gold">You&apos;re Minister in Charge</Badge>}
          {g.isHod && <Badge tone="gold">You&apos;re the {g.headLabel}</Badge>}
          {ledUnit && <Badge tone="green">You lead {ledUnit.name}</Badge>}
          {!ledUnit && myUnit && <Badge>Your unit: {myUnit.name}</Badge>}
          {g.handoverUntil && <Badge tone="gold">Handover: view-only until {ukDate(g.handoverUntil)}</Badge>}
        </div>
        {g.description && <p className="mt-1 text-[15px] text-ink-soft">{g.description}</p>}
        <p className="mt-2 text-[15px] text-ink">
          <span className="text-ink-soft">Minister in Charge:</span>{' '}
          {g.ministersInCharge.length ? g.ministersInCharge.map((p) => `${p.firstName} ${p.lastName}`).join(', ') : <span className="text-gold-700">not assigned yet</span>}
        </p>
        <p className="text-[15px] text-ink">
          <span className="text-ink-soft">{g.headLabel}:</span>{' '}
          {g.hod ? `${g.hod.firstName} ${g.hod.lastName}` : <span className="text-gold-700">not appointed yet</span>}
          <span className="text-ink-soft"> · {g.members.length} member{g.members.length === 1 ? '' : 's'}</span>
        </p>
        {g.autoRule && (
          <p className="mt-1 text-sm text-ink-soft">
            People are placed here automatically from their gender and date of birth, if they have their own account. You can still add or remove people; anyone removed stays out.
          </p>
        )}
      </div>

      {g.canAssignMinister && <MinisterCard g={g} send={send} reload={load} />}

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
    if (!confirm(`Remove the ${u.name} unit? Its members stay in ${g.name}, just without a unit.`)) return;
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
    if (!confirm(`Remove ${m.firstName} ${m.lastName} from ${g.name}?${note}`)) return;
    await send(`/ministry-teams/${g.id}/members/${m.id}`, { method: 'DELETE' });
    await reload();
  }
  async function place(m: Member, body: { unitId?: string | null; isUnitLeader?: boolean }) {
    await send(`/ministry-teams/${g.id}/members/${m.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    await reload();
  }
  async function makeHead(m: Member) {
    if (!confirm(`Make ${m.firstName} ${m.lastName} the ${g.headLabel}? The current one keeps view-only access for 7 days.`)) return;
    await send(`/ministry-teams/${g.id}/hod`, { method: 'POST', body: JSON.stringify({ personId: m.id }) });
    await reload();
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">Members ({g.members.length})</h2>
        {g.canManage && <p className="text-sm text-ink-soft">Contact details are shown to you as {g.isHod ? g.headLabel.toLowerCase() : 'a church admin'}. Please use them only for church purposes.</p>}
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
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
                    {m.unitId && (
                      <label className="flex items-center gap-1 text-sm text-ink">
                        <input type="checkbox" className="h-4 w-4" checked={m.isUnitLeader} onChange={(e) => place(m, { isUnitLeader: e.target.checked })} />
                        Unit leader
                      </label>
                    )}
                    {g.canAppointHead && !m.isHod && <Button size="sm" intent="secondary" onClick={() => makeHead(m)}>Make {g.kind === 'FELLOWSHIP' ? 'Head' : 'HOD'}</Button>}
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

function MinisterCard({ g, send, reload }: { g: GroupView; send: Fetch; reload: () => Promise<void> }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<(PersonRef & { memberNumber: string | null })[] | null>(null);
  async function search() {
    if (q.trim().length < 2) return;
    const ids = new Set(g.ministersInCharge.map((p) => p.id));
    const r = await send<(PersonRef & { memberNumber: string | null })[]>(`/ministry-teams/${g.id}/candidates?all=1&q=${encodeURIComponent(q)}`);
    setFound(r.filter((p) => !ids.has(p.id)));
  }
  async function add(personId: string) {
    await send(`/ministry-teams/${g.id}/overseers`, { method: 'POST', body: JSON.stringify({ personId }) });
    setFound(null);
    setQ('');
    await reload();
  }
  async function remove(p: PersonRef) {
    if (!confirm(`Remove ${p.firstName} ${p.lastName} as Minister in Charge of ${g.name}?`)) return;
    await send(`/ministry-teams/${g.id}/overseers/${p.id}`, { method: 'DELETE' });
    await reload();
  }
  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">Minister in Charge</h2>
        <p className="text-sm text-ink-soft">
          Oversees the {g.headLabel.toLowerCase()} and the whole {g.kind === 'FELLOWSHIP' ? 'fellowship' : 'department'}, and reports to the pastoral team. One person can be Minister in Charge of several groups.
        </p>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        {g.ministersInCharge.length === 0 && <p className="text-[15px] text-ink-soft">Not assigned yet.</p>}
        {g.ministersInCharge.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-md border border-ink/10 p-3">
            <div className="flex items-center gap-3">
              <Avatar firstName={p.firstName} lastName={p.lastName} photoUrl={p.photoUrl} size="sm" />
              <span className="font-medium text-ink">{p.firstName} {p.lastName}</span>
            </div>
            <Button size="sm" intent="secondary" onClick={() => remove(p)}>Remove</Button>
          </div>
        ))}
        <div className="flex items-end gap-2 border-t border-ink/10 pt-3">
          <div className="flex-1"><Input label="Assign a Minister in Charge" placeholder="Name or member number" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} /></div>
          <Button intent="secondary" onClick={search}>Search</Button>
        </div>
        {found && found.length === 0 && <p className="text-sm text-ink-soft">No one found.</p>}
        {found?.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-md border border-ink/10 p-2">
            <span className="text-[15px] text-ink">{p.firstName} {p.lastName}{p.memberNumber ? ` · ${p.memberNumber}` : ''}</span>
            <Button size="sm" onClick={() => add(p.id)}>Assign</Button>
          </div>
        ))}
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
