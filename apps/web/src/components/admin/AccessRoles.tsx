'use client';

import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Card, CardHeader, CardBody, Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';
import { ApiError } from '@/services/api-client';

const ROLE_OPTIONS = [
  { role: 'MEMBER', label: 'Member', note: 'Member portal', staff: false },
  { role: 'WORKER', label: 'Worker', note: 'Protocol tools such as Gift check', staff: false },
  { role: 'FINANCE_ADMIN', label: 'Finance admin', note: 'Admin dashboard: giving and Gift Aid', staff: true },
  { role: 'ADMIN', label: 'Administrator', note: 'Admin dashboard', staff: true },
  { role: 'MINISTER_IN_CHARGE', label: 'Minister in charge', note: 'Admin dashboard, pastoral', staff: true },
  { role: 'SUPER_ADMIN', label: 'Super Admin', note: 'Everything, including who has access. Church email only', staff: true },
] as const;

interface RolesState {
  roles: string[];
  churchAccount: boolean;
  staffDomain: string;
}

// Who can do what. Only a Super Admin can change it. Admin roles can go on
// any account; Super Admin only on a church-domain (e.g. @rccgcarlisle.org) account.
export function AccessRoles({ personId }: { personId: string }) {
  const { portalFetch } = usePortalApi();
  const { person } = useAuth();
  const canEdit = person?.roles.includes('SUPER_ADMIN') ?? false;
  const ask = useConfirm();
  const [state, setState] = useState<RolesState | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    portalFetch<RolesState>(`/people/${personId}/roles`).then((s) => {
      setState(s);
      setSelected(s.roles);
    });
  }, [portalFetch, personId]);

  if (!state) return null;

  function toggle(role: string) {
    setSelected((cur) => (cur.includes(role) ? cur.filter((r) => r !== role) : [...cur, role]));
  }

  async function save() {
    const removed = (state?.roles ?? []).filter((r) => !selected.includes(r));
    if (removed.length) {
      const names = removed.map((r) => r.replace(/_/g, ' ').toLowerCase()).join(', ');
      const ok = await ask({
        title: `Remove ${removed.length === 1 ? 'this role' : 'these roles'}?`,
        impact: `They will lose ${names} access, and everything that role lets them see or do, the next time they sign in.`,
        confirmLabel: 'Remove access',
      });
      if (!ok) return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const s = await portalFetch<RolesState>(`/people/${personId}/roles`, { method: 'PUT', body: JSON.stringify({ roles: selected }) });
      setState(s);
      setSelected(s.roles);
      setMessage('Access updated. It takes effect the next time they sign in.');
    } catch (err) {
      setMessage(err instanceof ApiError && err.status === 400 ? 'That change is not allowed. Super Admin needs a church email, and you cannot remove your own Super Admin role.' : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Lost phone: turn their two-step sign-in off so they can set it up again.
  async function resetTwoFactor() {
    if (!window.confirm('Reset two-step sign-in for this person? They will be signed out and asked to set it up again.')) return;
    setBusy(true);
    setMessage(null);
    try {
      await portalFetch(`/people/${personId}/2fa/reset`, { method: 'POST' });
      setMessage('Two-step sign-in reset. They will set it up again at their next sign-in.');
    } catch {
      setMessage('Could not reset two-step sign-in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const changed = [...selected].sort().join() !== [...state.roles].sort().join();

  return (
    <Card>
      <CardHeader className="flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-forest" aria-hidden />
        <h2 className="font-display text-lg font-semibold text-ink">Access</h2>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        <ul className="grid gap-2 sm:grid-cols-2">
          {ROLE_OPTIONS.map((o) => {
            const disabled = !canEdit || (o.role === 'SUPER_ADMIN' && !state.churchAccount && !selected.includes('SUPER_ADMIN'));
            return (
              <li key={o.role}>
                <label className={`flex items-start gap-3 rounded-xl border border-ivory-line p-3 ${disabled ? 'opacity-55' : 'cursor-pointer hover:border-brass'}`}>
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-forest" checked={selected.includes(o.role)} disabled={disabled} onChange={() => toggle(o.role)} />
                  <span>
                    <span className="block text-[16px] font-semibold text-midnight">{o.label}</span>
                    <span className="block text-[14px] text-[#3E4456]">{o.note}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {canEdit ? (
          <div className="flex items-center gap-3">
            <Button onClick={save} disabled={busy || !changed}>Save access</Button>
            <Button intent="ghost" onClick={resetTwoFactor} disabled={busy}>Reset two-step sign-in</Button>
            {message && <span className="text-[15px] text-[#3E4456]">{message}</span>}
          </div>
        ) : (
          <p className="text-[15px] text-[#3E4456]">Only a Super Admin can change access.</p>
        )}
      </CardBody>
    </Card>
  );
}
