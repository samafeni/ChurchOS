'use client';

import { useState } from 'react';
import { churchProfile } from '@/lib/church-profile';

export function CopyBankDetails() {
  const [copied, setCopied] = useState(false);
  const { accountName, sortCode, accountNumber } = churchProfile.bankDetails;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${accountName}\nSort code: ${sortCode}\nAccount: ${accountNumber}\nBank: Lloyds`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="mt-9 min-h-12 rounded-full border border-ivory/50 px-6 text-sm font-medium text-ivory hover:bg-ivory/10"
    >
      <span aria-live="polite">{copied ? 'Copied ✓' : 'Copy bank details'}</span>
    </button>
  );
}
