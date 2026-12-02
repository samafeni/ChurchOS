import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

// Brand gradients for the glow and border.
export const GLOW = {
  gold: 'linear-gradient(137deg,#F3DDA4 0%,#C8922A 48%,#E8C77A 100%)',
  green: 'linear-gradient(137deg,#C8E6A0 0%,#1E7A4A 48%,#0B4D2C 100%)',
  navy: 'linear-gradient(137deg,#9FB4EE 0%,#2D4BA0 48%,#E8C77A 100%)',
} as const;

export type GlowTone = keyof typeof GLOW;

interface GlowCardProps {
  tone: GlowTone;
  fill?: string;
  href?: string;
  external?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}

export function GlowCard({ tone, fill = '#ffffff', href, external, className = '', bodyClassName = '', children }: GlowCardProps) {
  const style = { ['--g' as string]: GLOW[tone], ['--fill' as string]: fill } as CSSProperties;
  const inner = (
    <>
      <span aria-hidden className="glow" />
      <span className={`glow-body flex flex-col ${bodyClassName}`}>{children}</span>
    </>
  );
  const cls = `glow-card group block ${className}`;
  if (href && external) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls} style={style}>{inner}</a>;
  if (href) return <Link href={href} className={cls} style={style}>{inner}</Link>;
  return <div className={cls} style={style}>{inner}</div>;
}
