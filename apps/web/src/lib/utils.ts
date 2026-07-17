import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Standard Tailwind pattern: clsx for conditional classes, tailwind-merge to
// resolve conflicts when a caller overrides a default (e.g. passing a
// different padding than the component's own).
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
