import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { church } from '@churchos/church-config';

// Brand gradients for the glow and border (the church's own, church-config).
export const GLOW = church.theme.glow;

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
