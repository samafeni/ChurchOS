import Image from 'next/image';
import { church, site } from '@/churches';

// Cut-out portrait of the lead pastors on a soft brand panel. The frame
// follows the photo's own proportions, so there is no empty band above
// their heads at any screen size.
export function PastorsPortrait({ className = '' }: { className?: string }) {
  return (
    <div className={`relative flex flex-col justify-end overflow-hidden px-6 pt-8 ${className}`} style={{ backgroundImage: church.theme.portraitBackground }}>
      <div aria-hidden className="absolute inset-x-10 bottom-0 h-px bg-brass/40" />
      <div className="relative mx-auto aspect-[755/614] w-full max-w-[560px]">
        <Image src={site.pastorsPhoto.src} alt={site.pastorsPhoto.alt} fill sizes="(min-width: 1024px) 560px, 100vw" className="object-contain object-bottom" />
      </div>
    </div>
  );
}
