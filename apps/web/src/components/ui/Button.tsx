import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-navy-400 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      intent: {
        primary: 'bg-navy text-white hover:bg-navy-700',
        // Gold is "highlights, CTA borders" per the brand sheet — an
        // outlined treatment rather than a filled gold button keeps it
        // legible (gold-on-white text fails contrast) while still reading
        // as the CTA accent.
        accent: 'border-2 border-gold bg-transparent text-navy-700 hover:bg-gold-50',
        secondary: 'border border-navy-100 bg-white text-navy hover:bg-navy-50',
        danger: 'bg-red text-white hover:bg-red-700',
        ghost: 'text-navy hover:bg-navy-50',
      },
      size: {
        sm: 'h-8 px-3 text-sm',
        md: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
      },
    },
    defaultVariants: {
      intent: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, intent, size, ...props }, ref) => {
  return <button ref={ref} className={cn(buttonVariants({ intent, size }), className)} {...props} />;
});
Button.displayName = 'Button';
