import Image from 'next/image';
import Link from 'next/link';
import { church } from '@churchos/church-config';

// Shared frame for sign-in, create-account and password pages.
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-ivory px-4 py-10">
      <Link href="/" className="mb-8 flex items-center gap-3">
        <Image src="/images/rccg-logo.png" alt="" width={48} height={48} />
        <span className="flex flex-col leading-none">
          <span className="font-brand text-[19px] font-medium tracking-[0.2em] text-midnight">{church.logoLines[0]}</span>
          <span className="mt-1.5 font-brand text-[12.5px] tracking-[0.16em] text-brass-dark">{church.logoLines[1]}</span>
        </span>
      </Link>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
