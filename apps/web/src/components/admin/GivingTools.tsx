'use client';

import { useCallback, useEffect, useState } from 'react';
import { BadgePercent, Check, Download, Link2, RefreshCw, X } from 'lucide-react';
import { Card, CardBody, Button, Input, Spinner } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { usePortalApi } from '@/hooks/usePortalApi';
import { ApiError } from '@/services/api-client';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { FUNDS } from '@/components/giving/BankTransferForm';

const FUND = Object.fromEntries(FUNDS.map((f) => [f.value, f.label]));
const TABS = [
  { key: 'report', label: 'Weekly report' },
  { key: 'confirm', label: 'Bank transfers to confirm' },
  { key: 'giftaid', label: 'Gift Aid claim' },
  { key: 'xero', label: 'Xero' },
] as const;
type Tab = (typeof TABS)[number]['key'];

// Finance tools: the weekly giving report, bank transfers to check against
// the statement, the HMRC Gift Aid claim and the Xero connection.
export function GivingTools() {
  const [tab, setTab] = useState<Tab>('report');
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('xero')) setTab('xero');
  }, []);
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn('rounded-full px-4 py-2 text-[15px] font-medium', tab === t.key ? 'bg-midnight text-ivory' : 'bg-white text-ink-soft ring-1 ring-ivory-line hover:text-midnight')}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'report' && <WeeklyReport />}
      {tab === 'confirm' && <ToConfirm />}
      {tab === 'giftaid' && <GiftAidClaim />}
      {tab === 'xero' && <XeroPanel />}
    </section>
  );
}

interface Week {
  weekStarting: string;
  total: number;
  byFund: Record<string, number>;
}

function WeeklyReport() {
  const { portalFetch } = usePortalApi();
  const [data, setData] = useState<{ weeks: Week[]; funds: { key: string; label: string }[] } | null>(null);
  useEffect(() => {
    portalFetch<typeof data>('/giving/reports/weekly?weeks=12').then(setData);
  }, [portalFetch]);
  if (!data) return <Spinner label="Loading report" />;
  const max = Math.max(1, ...data.weeks.map((w) => w.total));
  const sum = (k: string) => data.weeks.reduce((t, w) => t + (w.byFund[k] ?? 0), 0);
  return (
    <Card>
      <CardBody className="flex flex-col gap-4">
        <p className="text-[15px] text-ink-soft">Confirmed giving per week (Monday to Sunday), from Stewardship, Xero and confirmed bank transfers.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[15px]">
            <thead>
              <tr className="text-left text-ink-soft">
                <th className="pb-2 font-medium">Week starting</th>
                {data.funds.map((f) => (
                  <th key={f.key} className="pb-2 text-right font-medium">
                    {f.label}
                  </th>
                ))}
                <th className="pb-2 text-right font-semibold text-midnight">Total</th>
                <th className="w-[140px] pb-2" />
              </tr>
            </thead>
            <tbody>
              {data.weeks.map((w) => (
                <tr key={w.weekStarting} className="border-t border-ink/10">
                  <td className="py-2">{formatDate(w.weekStarting)}</td>
                  {data.funds.map((f) => (
                    <td key={f.key} className="py-2 text-right tabular-nums">
                      {w.byFund[f.key] ? formatCurrency(w.byFund[f.key]) : '–'}
                    </td>
                  ))}
                  <td className="py-2 text-right font-semibold tabular-nums text-midnight">{formatCurrency(w.total)}</td>
                  <td className="py-2 pl-3">
                    <div className="h-2 rounded-full bg-forest" style={{ width: `${(w.total / max) * 100}%` }} aria-hidden />
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-ink/20 font-semibold text-midnight">
                <td className="py-2">12 weeks</td>
                {data.funds.map((f) => (
                  <td key={f.key} className="py-2 text-right tabular-nums">
                    {formatCurrency(sum(f.key))}
                  </td>
                ))}
                <td className="py-2 text-right tabular-nums">{formatCurrency(data.weeks.reduce((t, w) => t + w.total, 0))}</td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
        {data.funds.length === 0 && <p className="text-[15px] text-ink-soft">No confirmed gifts in the last 12 weeks yet. Connect Xero to bring them in.</p>}
      </CardBody>
    </Card>
  );
}

interface Reported {
  id: string;
  giverName: string;
  giverEmail: string;
  giverPhone: string | null;
  amount: string;
  category: string;
  giftDate: string;
  bankReference: string | null;
  giftAid: boolean;
}

function ToConfirm() {
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const [rows, setRows] = useState<Reported[] | null>(null);
  const load = useCallback(() => portalFetch<Reported[]>('/giving/bank-transfers?status=pending').then(setRows), [portalFetch]);
  useEffect(() => {
    load();
  }, [load]);
  async function act(id: string, ok: boolean) {
    await portalFetch(`/giving/bank-transfers/${id}/${ok ? 'confirm' : 'reject'}`, { method: 'POST' });
    toast(ok ? 'Confirmed: it is on the bank statement.' : 'Marked as not received.');
    load();
  }
  if (!rows) return <Spinner label="Loading" />;
  if (!rows.length) return <p className="text-[15px] text-ink-soft">Nothing to confirm. Bank transfers people tell us about appear here.</p>;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px] text-ink-soft">Check each one against the bank statement. Only confirmed gifts count in reports and the Gift Aid claim.</p>
      {rows.map((r) => (
        <Card key={r.id}>
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-midnight">
                {formatCurrency(Number(r.amount))} · {FUND[r.category] ?? r.category} {r.giftAid && <BadgePercent className="ml-1 inline h-4 w-4 text-brass-dark" aria-label="Gift Aid" />}
              </p>
              <p className="text-[15px] text-ink-soft">
                {r.giverName} · {formatDate(r.giftDate)}
                {r.bankReference ? ` · ref “${r.bankReference}”` : ''} · {r.giverEmail}
                {r.giverPhone ? ` · ${r.giverPhone}` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" intent="primary" onClick={() => act(r.id, true)}>
                <Check className="mr-1 h-4 w-4" aria-hidden /> Received
              </Button>
              <Button size="sm" intent="ghost" onClick={() => act(r.id, false)}>
                <X className="mr-1 h-4 w-4" aria-hidden /> Not found
              </Button>
            </div>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

interface Claim {
  count: number;
  total: number;
  giftAidValue: number;
  rows: { donationId: string; firstName: string; lastName: string; postcode: string; date: string; amount: number }[];
  csv: string;
}

function GiftAidClaim() {
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const year = new Date().getFullYear();
  const [from, setFrom] = useState(`${new Date().getMonth() < 3 ? year - 1 : year}-04-06`);
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [claim, setClaim] = useState<Claim | null>(null);

  async function load() {
    setClaim(await portalFetch<Claim>(`/giving/gift-aid/claim?from=${from}&to=${to}`));
  }
  function download() {
    if (!claim) return;
    const url = URL.createObjectURL(new Blob([claim.csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `gift-aid-claim-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  async function markClaimed() {
    if (!claim || !window.confirm(`Mark these ${claim.count} gifts as claimed? Do this after you have submitted the claim to HMRC.`)) return;
    const r = await portalFetch<{ marked: number }>('/giving/gift-aid/claim/mark-claimed', { method: 'POST', body: JSON.stringify({ donationIds: claim.rows.map((x) => x.donationId) }) });
    toast(`${r.marked} gifts marked as claimed.`);
    load();
  }

  return (
    <Card>
      <CardBody className="flex flex-col gap-4">
        <p className="text-[15px] text-ink-soft">
          Confirmed bank-transfer gifts with Gift Aid that haven&apos;t been claimed yet. Download the list, paste it into HMRC&apos;s Gift Aid schedule spreadsheet and submit it through
          Charities Online. Gifts made through Stewardship are claimed by Stewardship, so they are not included here.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <Input type="date" label="From" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input type="date" label="To" value={to} onChange={(e) => setTo(e.target.value)} />
          <Button intent="primary" onClick={load}>
            Show gifts
          </Button>
        </div>
        {claim && (
          <>
            <p className="text-[16px] text-midnight">
              <strong>{claim.count}</strong> gifts totalling <strong>{formatCurrency(claim.total)}</strong>. Gift Aid to claim: <strong>{formatCurrency(claim.giftAidValue)}</strong>.
            </p>
            {claim.count > 0 && (
              <>
                <ul className="max-h-64 overflow-y-auto text-[15px]">
                  {claim.rows.map((r) => (
                    <li key={r.donationId} className="flex justify-between border-t border-ink/10 py-1.5">
                      <span>
                        {r.firstName} {r.lastName} · {r.postcode}
                      </span>
                      <span className="tabular-nums">
                        {formatDate(r.date)} · {formatCurrency(r.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Button intent="primary" onClick={download}>
                    <Download className="mr-1.5 h-4 w-4" aria-hidden /> Download for HMRC (CSV)
                  </Button>
                  <Button intent="secondary" onClick={markClaimed}>
                    Mark as claimed
                  </Button>
                </div>
              </>
            )}
          </>
        )}
      </CardBody>
    </Card>
  );
}

interface XeroStatus {
  configured: boolean;
  connected: boolean;
  organisation: string | null;
  lastSyncAt: string | null;
  lastSyncSummary: string | null;
  redirectUri: string;
}

function XeroPanel() {
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const [s, setS] = useState<XeroStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => portalFetch<XeroStatus>('/giving/xero').then(setS), [portalFetch]);
  useEffect(() => {
    load();
    const r = new URLSearchParams(window.location.search).get('xero');
    if (r === 'connected') toast('Xero is connected. Gifts are being brought in now.');
    if (r === 'failed') toast('Xero did not connect. Please try again.', 'error');
  }, [load, toast]);

  async function connect() {
    try {
      const { url } = await portalFetch<{ url: string }>('/giving/xero/connect', { method: 'POST' });
      window.location.href = url;
    } catch (err) {
      toast(err instanceof ApiError && err.detail ? err.detail : 'Could not start the Xero connection.', 'error');
    }
  }
  async function sync() {
    setBusy(true);
    const r = await portalFetch<{ summary: string }>('/giving/xero/sync', { method: 'POST' }).finally(() => setBusy(false));
    toast(r.summary);
    load();
  }

  if (!s) return <Spinner label="Loading" />;
  return (
    <Card>
      <CardBody className="flex flex-col gap-3 text-[15px]">
        {!s.configured ? (
          <p className="text-ink">
            Xero isn&apos;t set up yet. It needs a Xero app (made once at developer.xero.com) with this redirect address:
            <code className="mt-2 block rounded bg-ivory px-2 py-1 text-[14px]">{s.redirectUri}</code>
          </p>
        ) : s.connected ? (
          <>
            <p className="text-ink">
              Connected to <strong>{s.organisation}</strong>. Money received into the giving accounts (4000 Tithes, 4001 Offerings, 4002 Seed of Faith, 4003 Welfare, 4004 Building Fund, 4005 Missions, 4009 Thanksgiving) is brought in every morning.
            </p>
            {s.lastSyncAt && (
              <p className="text-ink-soft">
                Last brought in {formatDate(s.lastSyncAt)}: {s.lastSyncSummary}
              </p>
            )}
            <div>
              <Button intent="primary" onClick={sync} disabled={busy}>
                <RefreshCw className={cn('mr-1.5 h-4 w-4', busy && 'animate-spin')} aria-hidden /> Bring in now
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-ink">Connect the church&apos;s Xero so giving reports include everything recorded there. Access is read-only.</p>
            <div>
              <Button intent="primary" onClick={connect}>
                <Link2 className="mr-1.5 h-4 w-4" aria-hidden /> Connect Xero
              </Button>
            </div>
          </>
        )}
      </CardBody>
    </Card>
  );
}
