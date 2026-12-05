'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type Tone = 'success' | 'error';
interface ToastItem {
  id: number;
  text: string;
  tone: Tone;
}

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {});

// A short confirmation that slides up at the bottom of the screen, so a
// save is never silent. Disappears on its own after 5 seconds.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(1);

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);
  const show = useCallback((text: string, tone: Tone = 'success') => {
    const id = next.current++;
    setItems((all) => [...all.slice(-2), { id, text, tone }]);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <ToastCard key={t.id} item={t} onClose={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);
  const Icon = item.tone === 'success' ? CheckCircle2 : AlertCircle;
  return (
    <div
      role="status"
      className={cn(
        'pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-[16px] font-medium text-white shadow-lg motion-safe:animate-[toast-in_200ms_ease-out]',
        item.tone === 'success' ? 'bg-forest' : 'bg-red-700',
      )}
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden />
      <span className="flex-1">{item.text}</span>
      <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 hover:bg-white/15">
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

export const useToast = () => useContext(ToastContext);
