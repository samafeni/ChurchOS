import { TextareaHTMLAttributes, forwardRef, useId } from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className, id, rows = 4, ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;

    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={textareaId} className="text-[15px] font-medium text-midnight">
          {label}
        </label>
        <textarea
          id={textareaId}
          ref={ref}
          rows={rows}
          aria-invalid={!!error}
          className={cn(
            'rounded-xl border border-ivory-line bg-white px-3 py-2 text-[18px] text-ink placeholder:text-ink-faint focus:border-brass focus:outline-none focus:ring-2 focus:ring-brass/25',
            error && 'border-red focus:border-red focus:ring-red/20',
            className,
          )}
          {...props}
        />
        {error && <p className="text-[15px] text-red-700">{error}</p>}
      </div>
    );
  },
);
Textarea.displayName = 'Textarea';
