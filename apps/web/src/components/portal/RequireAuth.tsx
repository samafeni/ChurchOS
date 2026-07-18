'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';

// Second, real gate behind middleware.ts's coarse cookie check — middleware
// can't validate the refresh token (no secret/DB access at the edge), so a
// present-but-expired/invalid cookie only gets caught here, once
// AuthProvider's silent refresh has actually run and failed.
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { person, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !person) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, person, pathname, router]);

  if (isLoading || !person) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Loading your portal" />
      </div>
    );
  }

  return <>{children}</>;
}
