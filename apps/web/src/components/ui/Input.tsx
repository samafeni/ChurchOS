import { InputHTMLAttributes, forwardRef, useId } from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

// Label + error are built in rather than left to callers, since every form
// field in the spec (member form, prayer request, giving, ...) needs both —
// mobile-first means these can't be sacrificed to save vertical space.
export const Input = forwardRef<HTMLInputElement, InputProps>(({ label, error, className, id, ...props }, ref) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[15px] font-medium text-midnight">
        {label}
      </label>
      <input
        id={inputId}
        ref={ref}
        aria-invalid={!!error}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={cn(
          'h-12 rounded-xl border border-ivory-line bg-white px-3 text-[18px] text-ink placeholder:text-ink-faint focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25',
          error && 'border-red focus:border-red focus:ring-red/20',
          className,
        )}
        {...props}
      />
      {error && (
        <p id={`${inputId}-error`} className="text-[15px] text-red-700">
          {error}
        </p>
      )}
    </div>
  );
});
Input.displayName = 'Input';
