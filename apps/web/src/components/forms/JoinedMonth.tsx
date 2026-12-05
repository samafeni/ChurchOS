'use client';

import { useState } from 'react';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "When did you start attending?" as a month and a year (e.g. June 2023).
// Puts "YYYY-MM" in a hidden field called `name` for the form to send.
export function JoinedMonth({ name = 'joinedChurchOn', defaultValue, label = 'When did you start attending?' }: { name?: string; defaultValue?: string | null; label?: string }) {
  const now = new Date();
  const [year, setYear] = useState(defaultValue ? defaultValue.slice(0, 4) : '');
  const [month, setMonth] = useState(defaultValue ? defaultValue.slice(5, 7) : '');
  const years = Array.from({ length: now.getFullYear() - 1989 }, (_, i) => String(now.getFullYear() - i));
  const value = year && month ? `${year}-${month}` : '';
  const select = 'h-12 rounded-xl border border-ivory-line bg-white px-3 text-[17px] text-ink focus:border-brass focus:outline-none';
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[15px] font-medium text-midnight">{label}</legend>
      <div className="flex gap-2">
        <select aria-label="Month" className={`${select} flex-1`} value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => {
            const v = String(i + 1).padStart(2, '0');
            const future = year === String(now.getFullYear()) && i > now.getMonth();
            return (
              <option key={m} value={v} disabled={future}>
                {m}
              </option>
            );
          })}
        </select>
        <select aria-label="Year" className={`${select} w-[120px]`} value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">Year</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>
      <input type="hidden" name={name} value={value} />
    </fieldset>
  );
}

export const joinedLabel = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;
