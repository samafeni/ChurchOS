'use client';

import { useState } from 'react';
import { Globe, Search } from 'lucide-react';
import { Input } from '@/components/ui';
import { apiFetch, ApiError } from '@/services/api-client';

interface Found {
  line1: string;
  line2: string;
  town: string;
  postcode: string;
  label: string;
}

// Every country except the UK, named in English, A to Z.
const CODES =
  'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI KH CM CA CV CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG KP MK NO OM PK PW PS PA PG PY PE PH PL PT QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE US UY UZ VU VE VN YE ZM ZW'.split(' ');
let countries: { code: string; name: string }[] | null = null;
function countryList() {
  if (!countries) {
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    countries = CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name));
  }
  return countries;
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
  // Overseas addresses (country, town, optional postal code).
  allowInternational?: boolean;
  defaultCountry?: string | null;
  defaultTown?: string | null;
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
  allowInternational = true,
  defaultCountry = null,
  defaultTown = null,
}: Props) {
  const [abroad, setAbroad] = useState(Boolean(defaultCountry && defaultCountry !== 'GB'));
  const [country, setCountry] = useState(defaultCountry && defaultCountry !== 'GB' ? defaultCountry : '');
  const [town, setTown] = useState(defaultTown ?? '');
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

  const toggle = allowInternational && (
    <button
      type="button"
      onClick={() => setAbroad((a) => !a)}
      className="flex w-fit items-center gap-1.5 text-[14px] font-medium text-forest hover:underline"
    >
      <Globe className="h-4 w-4" aria-hidden /> {abroad ? 'My address is in the UK' : 'I live outside the UK'}
    </button>
  );

  if (abroad) {
    return (
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[15px] font-medium text-midnight">Country</span>
          <select
            name="country"
            required={required}
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="h-12 rounded-xl border border-ivory-line bg-white px-3 text-[17px] text-ink focus:border-brass focus:outline-none"
          >
            <option value="">Choose your country</option>
            {countryList().map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <Input name={line1Name} label="House and street" value={line1} onChange={(e) => setLine1(e.target.value)} required={required} autoComplete="address-line1" />
        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <Input name="townCity" label="Town or city" value={town} onChange={(e) => setTown(e.target.value)} required={required} autoComplete="address-level2" />
          <Input name={postcodeName} label="Postal code (if any)" value={postcode} onChange={(e) => setPostcode(e.target.value.toUpperCase())} autoComplete="postal-code" />
        </div>
        {toggle}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <input type="hidden" name="country" value="" />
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
      {toggle}
    </div>
  );
}
