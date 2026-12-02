import Image from 'next/image';

// The church's logo lockup, matching rccgcarlisle.org: the RCCG seal with
// "CARLISLE" over "PRAYER CHAPEL" in Cinzel, the second line in gold.
export function Logo({ size = 'md' }: { size?: 'md' | 'sm' }) {
  const seal = size === 'md' ? 'h-11 w-11 md:h-12 md:w-12' : 'h-10 w-10';
  return (
    <span className="flex items-center gap-3">
      <Image src="/images/rccg-logo.png" alt="The Redeemed Christian Church of God" width={48} height={48} className={seal} priority={size === 'md'} />
      <span className="flex flex-col leading-none">
        <span className="font-brand text-[17px] font-medium tracking-[0.2em] text-ivory md:text-[19px]">CARLISLE</span>
        <span className="mt-1.5 font-brand text-[11.5px] tracking-[0.16em] text-brass md:text-[12.5px]">PRAYER CHAPEL</span>
      </span>
    </span>
  );
}
