'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui';
import { apiFetch, ApiError } from '@/services/api-client';

interface Found {
  line1: string;
  line2: string;
  town: string;
  postcode: string;
  label: string;
}

interface Props {
  // Form field names, so the parent form reads them with FormData as before.
  line1Name?: string;
  postcodeName?: string;
  line1Label?: string;
  defaultLine1?: string;
  defaultPostcode?: string;
  required?: boolean;
  onFound?: (a: Found) => void;
}

// Address by postcode: type the postcode, pick the home from the list, and
// the first line of the address is filled in. Typing it by hand is still
// possible, and is the only way if the search is off.
export function PostcodeLookup({
  line1Name = 'addressLine1',
  postcodeName = 'postcode',
  line1Label = 'First line of address',
  defaultLine1 = '',
  defaultPostcode = '',
  required = false,
  onFound,
}: Props) {
  const [postcode, setPostcode] = useState(defaultPostcode);
  const [line1, setLine1] = useState(defaultLine1);
  const [results, setResults] = useState<Found[] | null>(null);
  const [manual, setManual] = useState(Boolean(defaultLine1));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function find() {
    setNote(null);
    setResults(null);
    if (postcode.trim().length < 5) return setNote('Please type the full postcode.');
    setBusy(true);
    try {
      const r = await apiFetch<{ postcode: string; addresses: Found[] }>(`/address/lookup?postcode=${encodeURIComponent(postcode)}`);
      setPostcode(r.postcode || postcode);
      if (!r.addresses.length) {
        setNote('We could not find that postcode. Please check it, or enter your address yourself.');
        setManual(true);
      } else setResults(r.addresses);
    } catch (err) {
      setManual(true);
      setNote(err instanceof ApiError && err.status === 503 ? null : 'Address search is not working just now. Please enter your address yourself.');
    } finally {
      setBusy(false);
    }
  }

  function pick(i: number) {
    const a = results?.[i];
    if (!a) return;
    setLine1(a.line1);
    setPostcode(a.postcode);
    setManual(true);
    setResults(null);
    onFound?.(a);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <div className="flex-1 sm:max-w-[220px]">
          <Input
            name={postcodeName}
            label="Postcode"
            value={postcode}
            onChange={(e) => setPostcode(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void find();
              }
            }}
            required={required}
            autoComplete="postal-code"
          />
        </div>
        <button
          type="button"
          onClick={find}
          disabled={busy}
          className="flex h-12 items-center gap-2 rounded-xl bg-midnight px-4 text-[15px] font-semibold text-ivory hover:bg-midnight-deep disabled:opacity-60"
        >
          <Search className="h-4 w-4" aria-hidden /> {busy ? 'Finding…' : 'Find address'}
        </button>
      </div>

      {results && (
        <label className="flex flex-col gap-1.5">
          <span className="text-[15px] font-medium text-midnight">Choose your address</span>
          <select
            className="h-12 rounded-xl border border-ivory-line bg-white px-3 text-[17px] focus:border-brass focus:outline-none"
            defaultValue=""
            onChange={(e) => pick(Number(e.target.value))}
          >
            <option value="" disabled>
              {results.length} addresses found, pick yours
            </option>
            {results.map((a, i) => (
              <option key={a.label} value={i}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {note && <p className="text-[14px] text-ink-soft">{note}</p>}

      <Input
        name={line1Name}
        label={line1Label}
        value={line1}
        onChange={(e) => setLine1(e.target.value)}
        required={required}
        autoComplete="address-line1"
        placeholder={manual ? undefined : 'Filled in when you pick your address'}
        hint={manual ? undefined : 'Search by postcode above, or type it here yourself.'}
      />
    </div>
  );
}
