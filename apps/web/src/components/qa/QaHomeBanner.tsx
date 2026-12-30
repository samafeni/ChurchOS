'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { usePortalApi } from '@/hooks/usePortalApi';
import { hhmm, RoundState } from './qa-ui';

// On the portal home: heads of department and QA officers see their next
// service checks (nothing shows for everyone else).
export function QaHomeBanner() {
  const { portalFetch } = usePortalApi();
  const [next, setNext] = useState<{ count: number; open: number; overdue: number; due: string; service: string; officer: boolean } | null>(null);
  useEffect(() => {
    portalFetch<{ officer: boolean; services: { service: { name: string }; checks: { state: RoundState; dueAt: string }[] }[] }>('/qa/my')
      .then((d) => {
        const s = d.services.find((x) => x.checks.some((c) => !['done', 'late', 'verified'].includes(c.state)));
        if (!s) return;
        const todo = s.checks.filter((c) => !['done', 'late', 'verified'].includes(c.state));
        setNext({ count: todo.length, open: todo.filter((c) => c.state === 'open').length, overdue: todo.filter((c) => c.state === 'overdue').length, due: todo[0].dueAt, service: s.service.name, officer: d.officer });
      })
      .catch(() => undefined);
  }, [portalFetch]);
  if (!next) return null;
  return (
    <Link href="/portal/qa" className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-[15px] ${next.overdue ? 'border-red-300 bg-red-50' : 'border-navy/20 bg-navy-50'}`}>
      <ClipboardCheck className="h-5 w-5 shrink-0 text-navy" aria-hidden />
      <span className="flex-1 text-ink">
        <strong>Service checks:</strong> {next.count} to do for {next.service}
        {next.overdue ? `, ${next.overdue} overdue` : next.open ? `, ${next.open} open now` : `, first due ${hhmm(next.due)}`}.
      </span>
      <span className="font-semibold text-navy">Open</span>
    </Link>
  );
}
