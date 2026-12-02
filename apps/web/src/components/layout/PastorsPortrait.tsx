import Image from 'next/image';

// Cut-out portrait of the lead pastors on a soft brand panel. The frame
// follows the photo's own proportions, so there is no empty band above
// their heads at any screen size.
export function PastorsPortrait({ className = '' }: { className?: string }) {
  return (
    <div className={`relative flex flex-col justify-end overflow-hidden bg-[radial-gradient(120%_90%_at_50%_100%,#F1E6CC_0%,#F7F1E3_55%,#FBF8F1_100%)] px-6 pt-8 ${className}`}>
      <div aria-hidden className="absolute inset-x-10 bottom-0 h-px bg-brass/40" />
      <div className="relative mx-auto aspect-[755/614] w-full max-w-[560px]">
        <Image src="/images/pastors-couple-cut.png" alt="Pastor Samuel Afeni and Pastor Christabel Afeni" fill sizes="(min-width: 1024px) 560px, 100vw" className="object-contain object-bottom" />
      </div>
    </div>
  );
}
