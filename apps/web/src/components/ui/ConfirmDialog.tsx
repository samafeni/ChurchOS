'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

export interface ConfirmOptions {
  title: string; // e.g. "Delete this household?"
  impact: string | string[]; // what will happen, in plain words
  confirmLabel?: string; // e.g. "Delete household"
}

type Ask = (o: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<Ask>(async () => false);

// Every delete or removal asks first (church decision 22/12/2026): a pop-up
// with what will happen and "This action cannot be undone."
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<(v: boolean) => void>();

  const ask = useCallback<Ask>(
    (o) =>
      new Promise<boolean>((resolve) => {
        resolver.current = resolve;
        setOpen(o);
      }),
    [],
  );
  const close = useCallback((v: boolean) => {
    resolver.current?.(v);
    resolver.current = undefined;
    setOpen(null);
  }, []);

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {open && <Dialog o={open} onClose={close} />}
    </ConfirmContext.Provider>
  );
}

function Dialog({ o, onClose }: { o: ConfirmOptions; onClose: (v: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const lines = Array.isArray(o.impact) ? o.impact : [o.impact];

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-midnight/60 p-4" onClick={() => onClose(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-impact"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="confirm-title" className="font-display text-xl font-semibold text-ink">
              {o.title}
            </h2>
            <div id="confirm-impact" className="mt-2 flex flex-col gap-1.5 text-[15px] leading-snug text-ink-soft">
              {lines.map((l) => (
                <p key={l}>{l}</p>
              ))}
            </div>
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[14px] font-semibold text-red-800">This action cannot be undone.</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button ref={cancelRef} type="button" onClick={() => onClose(false)} className="rounded-[10px] border border-ink/15 px-4 py-2.5 text-[15px] font-semibold text-ink hover:border-ink/40">
            Cancel
          </button>
          <button type="button" onClick={() => onClose(true)} className="rounded-[10px] bg-red-700 px-4 py-2.5 text-[15px] font-semibold text-white hover:bg-red-800">
            {o.confirmLabel ?? 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
