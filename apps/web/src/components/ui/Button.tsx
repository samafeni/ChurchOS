import { ButtonHTMLAttributes, forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brass disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      intent: {
        primary: 'bg-midnight text-ivory hover:bg-midnight-deep',
        // Gold is "highlights, CTA borders" per the brand sheet — an
        // outlined treatment rather than a filled gold button keeps it
        // legible (gold-on-white text fails contrast) while still reading
        // as the CTA accent.
        accent: 'bg-brass text-midnight hover:bg-brass-light',
        secondary: 'border border-midnight/20 bg-white text-midnight hover:border-midnight/40',
        danger: 'bg-red text-white hover:bg-red-700',
        ghost: 'text-midnight hover:bg-midnight/5',
      },
      size: {
        sm: 'h-9 px-4 text-[15px]',
        md: 'h-11 px-6 text-[15px]',
        lg: 'h-14 px-8 text-[15px]',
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
