'use client';

import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Pencil, Trash2, Users } from 'lucide-react';
import { Container, Card, CardBody, Input, Select, Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';
import { formatDmy } from '@/lib/format';
import { ApiError } from '@/services/api-client';
import { church } from '@churchos/church-config';

interface AttendanceRecord {
  id: string;
  date: string;
  service: string;
  men: number;
  women: number;
  teens: number;
  children: number;
  total: number;
  sundaySchool: number | null;
  newComers: number | null;
  newConverts: number | null;
  notes: string | null;
}

const SERVICES = church.attendanceServices;
// Church 1 counts its 2nd (main) service most; otherwise the first listed.
const DEFAULT_SERVICE = SERVICES.includes('2nd service') ? '2nd service' : SERVICES[0];
const today = () => new Date().toISOString().slice(0, 10);

type Form = {
  date: string;
  service: string;
  men: string;
  women: string;
  teens: string;
  children: string;
  sundaySchool: string;
  newComers: string;
  newConverts: string;
  notes: string;
};
const blank = (): Form => ({ date: today(), service: DEFAULT_SERVICE, men: '', women: '', teens: '', children: '', sundaySchool: '', newComers: '', newConverts: '', notes: '' });
const num = (v: string) => (v.trim() === '' ? 0 : Math.max(0, parseInt(v, 10) || 0));
const opt = (v: string) => (v.trim() === '' ? undefined : Math.max(0, parseInt(v, 10) || 0));

// Ushers and protocol enter the head-count after each meeting. Saving the
// same date and service again corrects that meeting's numbers.
export function AttendanceEntry() {
  const ask = useConfirm();
  const { portalFetch } = usePortalApi();
  const { person } = useAuth();
  const canDelete = (['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'] as const).some((r) => person?.roles.includes(r));
  const [f, setF] = useState<Form>(blank);
  const [records, setRecords] = useState<AttendanceRecord[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => portalFetch<AttendanceRecord[]>('/attendance?limit=30').then(setRecords).catch(() => setRecords([])), [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);

  const total = num(f.men) + num(f.women) + num(f.teens) + num(f.children);
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((c) => ({ ...c, [k]: e.target.value }));
  const existing = records?.find((r) => r.date.slice(0, 10) === f.date && r.service === f.service);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!f.date || !f.service.trim()) return setMsg({ ok: false, text: 'Please choose the date and the service.' });
    if (total === 0) return setMsg({ ok: false, text: 'Please enter the head-count.' });
    setBusy(true);
    try {
      await portalFetch('/attendance', {
        method: 'PUT',
        body: JSON.stringify({
          date: f.date,
          service: f.service.trim(),
          men: num(f.men),
          women: num(f.women),
          teens: num(f.teens),
          children: num(f.children),
          sundaySchool: opt(f.sundaySchool),
          newComers: opt(f.newComers),
          newConverts: opt(f.newConverts),
          notes: f.notes.trim() || undefined,
        }),
      });
      setMsg({ ok: true, text: `Saved: ${f.service} on ${formatDmy(f.date)}, ${total} people. Thank you!` });
      setF((c) => ({ ...blank(), date: c.date, service: c.service }));
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError && err.detail ? err.detail : 'Not saved. Please check the numbers and try again.' });
    } finally {
      setBusy(false);
    }
  }

  function edit(r: AttendanceRecord) {
    const s = (n: number | null) => (n === null || n === undefined ? '' : String(n));
    setF({ date: r.date.slice(0, 10), service: r.service, men: s(r.men), women: s(r.women), teens: s(r.teens), children: s(r.children), sundaySchool: s(r.sundaySchool), newComers: s(r.newComers), newConverts: s(r.newConverts), notes: r.notes ?? '' });
    setMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function remove(r: AttendanceRecord) {
    if (!(await ask({ title: 'Delete this head count?', impact: `The ${r.service} count for ${formatDmy(r.date)} (${r.total} people) will be removed from attendance and the reports.`, confirmLabel: 'Delete count' }))) return;
    await portalFetch(`/attendance/${r.id}`, { method: 'DELETE' });
    await load();
  }

  const serviceOptions = [...new Set([...SERVICES, f.service])].map((s) => ({ value: s, label: s }));

  return (
    <Container className="py-8">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <div>
          <p className="text-[13px] font-semibold uppercase tracking-[0.2em] text-forest">Ushers &amp; protocol</p>
          <h1 className="font-display text-2xl font-semibold text-ink">Attendance</h1>
          <p className="mt-1 text-[15px] text-ink-soft">Enter the head-count after each meeting. Entering the same date and service again corrects it.</p>
        </div>

        <Card>
          <CardBody>
            <form onSubmit={save} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Date" type="date" max={today()} value={f.date} onChange={set('date')} required />
                <Select label="Service" options={serviceOptions} value={f.service} onChange={set('service')} />
              </div>
              {existing && (
                <p className="rounded-md bg-amber-50 px-3 py-2 text-[14px] text-amber-900">
                  This meeting already has a count ({existing.total} people). Saving will replace it.
                </p>
              )}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Input label="Men" type="number" inputMode="numeric" min={0} value={f.men} onChange={set('men')} />
                <Input label="Women" type="number" inputMode="numeric" min={0} value={f.women} onChange={set('women')} />
                <Input label="Children" type="number" inputMode="numeric" min={0} value={f.children} onChange={set('children')} />
                <Input label="Teens" type="number" inputMode="numeric" min={0} value={f.teens} onChange={set('teens')} />
              </div>
              <p className="flex items-center gap-2 rounded-md bg-navy/5 px-3 py-2 font-display text-[20px] text-midnight">
                <Users className="h-5 w-5" aria-hidden /> Total: {total}
              </p>
              <div className="grid grid-cols-3 gap-4">
                <Input label="Sunday school" type="number" inputMode="numeric" min={0} value={f.sundaySchool} onChange={set('sundaySchool')} hint="Optional" />
                <Input label="New comers" type="number" inputMode="numeric" min={0} value={f.newComers} onChange={set('newComers')} hint="Optional" />
                <Input label="New converts" type="number" inputMode="numeric" min={0} value={f.newConverts} onChange={set('newConverts')} hint="Optional" />
              </div>
              <Input label="Notes (optional)" value={f.notes} onChange={set('notes')} maxLength={500} />
              {msg && (
                <p className={`flex items-center gap-2 text-[15px] ${msg.ok ? 'text-forest' : 'text-red-700'}`} role="status">
                  {msg.ok && <CheckCircle2 className="h-5 w-5" aria-hidden />} {msg.text}
                </p>
              )}
              <Button type="submit" size="lg" disabled={busy}>
                {busy ? 'Saving…' : existing ? 'Update count' : 'Save count'}
              </Button>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <h2 className="font-display text-lg font-semibold text-ink">Recent meetings</h2>
            {!records ? (
              <Spinner label="Loading" />
            ) : records.length === 0 ? (
              <p className="mt-2 text-[15px] text-ink-soft">No counts yet.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-[14px]">
                  <thead className="text-[12px] uppercase tracking-wider text-ink-soft">
                    <tr>
                      <th className="py-2 pr-2">Date</th>
                      <th className="pr-2">Service</th>
                      <th className="hidden pr-2 text-right sm:table-cell">Men</th>
                      <th className="hidden pr-2 text-right sm:table-cell">Women</th>
                      <th className="hidden pr-2 text-right sm:table-cell">Children</th>
                      <th className="hidden pr-2 text-right sm:table-cell">Teens</th>
                      <th className="pr-2 text-right">Total</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((r) => (
                      <tr key={r.id} className="border-t border-ink/10">
                        <td className="py-2 pr-2">{formatDmy(r.date)}</td>
                        <td className="pr-2">{r.service}</td>
                        <td className="hidden pr-2 text-right sm:table-cell">{r.men}</td>
                        <td className="hidden pr-2 text-right sm:table-cell">{r.women}</td>
                        <td className="hidden pr-2 text-right sm:table-cell">{r.children}</td>
                        <td className="hidden pr-2 text-right sm:table-cell">{r.teens}</td>
                        <td className="pr-2 text-right font-semibold">{r.total}</td>
                        <td className="whitespace-nowrap text-right">
                          <button type="button" onClick={() => edit(r)} className="inline-flex items-center gap-1 px-1 font-semibold text-navy" aria-label={`Edit ${r.service} on ${formatDmy(r.date)}`}>
                            <Pencil className="h-4 w-4" aria-hidden /> Edit
                          </button>
                          {canDelete && (
                            <button type="button" onClick={() => remove(r)} className="inline-flex items-center px-1 text-red-700" aria-label={`Delete ${r.service} on ${formatDmy(r.date)}`}>
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </Container>
  );
}
