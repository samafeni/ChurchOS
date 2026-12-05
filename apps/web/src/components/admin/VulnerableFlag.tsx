'use client';

import { useEffect, useState } from 'react';
import { HeartHandshake, Lock } from 'lucide-react';
import { Card, CardHeader, CardBody, Button, Textarea } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth } from '@/lib/auth-context';
import { formatDate } from '@/lib/format';

interface FlagState {
  isVulnerable: boolean;
  note: string | null;
  since: string | null;
  setBy: string | null;
}

// Safeguarding: someone the pastors are looking after closely. This is not
// "At risk", which means at risk of drifting away from church. Only Super
// Admins see this card; the API refuses everyone else.
export function VulnerableFlag({ personId }: { personId: string }) {
  const { portalFetch } = usePortalApi();
  const { person } = useAuth();
  const toast = useToast();
  const isSuperAdmin = person?.roles.includes('SUPER_ADMIN') ?? false;
  const [state, setState] = useState<FlagState | null>(null);
  const [checked, setChecked] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) return;
    portalFetch<FlagState>(`/people/${personId}/vulnerable`).then((s) => {
      setState(s);
      setChecked(s.isVulnerable);
      setNote(s.note ?? '');
    });
  }, [portalFetch, personId, isSuperAdmin]);

  if (!isSuperAdmin || !state) return null;

  async function save() {
    setBusy(true);
    try {
      const s = await portalFetch<FlagState>(`/people/${personId}/vulnerable`, {
        method: 'PUT',
        body: JSON.stringify({ isVulnerable: checked, note: checked ? note : undefined }),
      });
      setState(s);
      setNote(s.note ?? '');
      toast(s.isVulnerable ? 'Marked as vulnerable.' : 'Vulnerable flag removed.');
    } catch {
      toast('Could not save. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const changed = checked !== state.isVulnerable || (checked && note !== (state.note ?? ''));

  return (
    <Card className={state.isVulnerable ? 'border-[#8A3B12]/40' : undefined}>
      <CardHeader className="flex items-center gap-2">
        <HeartHandshake className="h-5 w-5 text-[#8A3B12]" aria-hidden />
        <h2 className="font-display text-lg font-semibold text-ink">Vulnerable</h2>
        <span className="ml-auto inline-flex items-center gap-1 text-[13px] text-ink-soft">
          <Lock className="h-3.5 w-3.5" aria-hidden /> Pastors only
        </span>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        <label className="flex items-start gap-3 text-[16px] text-ink">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-[#8A3B12]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>
            This person is vulnerable and needs extra care.
            <span className="block text-[14px] text-ink-soft">Different from &ldquo;At risk&rdquo;, which means drifting away from church.</span>
          </span>
        </label>
        {checked && (
          <Textarea label="Private note (optional)" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        )}
        {state.isVulnerable && state.since && (
          <p className="text-[14px] text-ink-soft">
            Marked {formatDate(state.since)}
            {state.setBy ? ` by ${state.setBy}` : ''}.
          </p>
        )}
        <div>
          <Button intent="primary" onClick={save} disabled={busy || !changed}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}
