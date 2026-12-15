import Image from 'next/image';
import { church } from '@churchos/church-config';

// The church's logo lockup: the RCCG seal with the church's name in two
// lines of Cinzel ("CARLISLE" over "PRAYER CHAPEL"), the second in gold.
export function Logo({ size = 'md' }: { size?: 'md' | 'sm' }) {
  const seal = size === 'md' ? 'h-11 w-11 md:h-12 md:w-12' : 'h-10 w-10';
  return (
    <span className="flex items-center gap-3">
      <Image src="/images/rccg-logo.png" alt="The Redeemed Christian Church of God" width={48} height={48} className={seal} priority={size === 'md'} />
      <span className="flex flex-col leading-none">
        <span className="font-brand text-[19px] font-medium tracking-[0.2em] text-ivory md:text-[19px]">{church.logoLines[0]}</span>
        <span className="mt-1.5 font-brand text-[14px] tracking-[0.16em] text-brass md:text-[14px]">{church.logoLines[1]}</span>
      </span>
    </span>
  );
}
