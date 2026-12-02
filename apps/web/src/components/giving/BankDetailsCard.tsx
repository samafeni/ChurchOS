'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Card, CardBody } from '@/components/ui';
import { churchProfile } from '@/lib/church-profile';

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex items-center justify-between border-b border-ink/10 py-2 last:border-0">
      <div>
        <p className="text-[14px] uppercase tracking-wide text-ink-faint">{label}</p>
        <p className="font-medium text-ink">{value}</p>
      </div>
      <button onClick={copy} type="button" className="text-ink-soft hover:text-navy" aria-label={`Copy ${label}`}>
        {copied ? <Check className="h-4 w-4 text-green-700" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}

// Copyable + "send to email/WhatsApp" (§6.10) — the sending half needs
// actual email/WhatsApp dispatch (Phase 13), so this covers copy-to-clipboard
// now and leaves send-to-self as a follow-up once that's wired.
export function BankDetailsCard() {
  const { bankDetails } = churchProfile;
  return (
    <Card>
      <CardBody>
        <CopyRow label="Account Name" value={bankDetails.accountName} />
        <CopyRow label="Account Number" value={bankDetails.accountNumber} />
        <CopyRow label="Sort Code" value={bankDetails.sortCode} />
      </CardBody>
    </Card>
  );
}
