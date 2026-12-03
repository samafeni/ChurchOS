'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';

const ADMIN_ROLES = ['SUPER_ADMIN', 'MINISTER_IN_CHARGE', 'ADMIN', 'FINANCE_ADMIN'];

// HOD's "simplified dashboard" (§3.1) is scoped to their own team and
// already lives in the Member Portal (/portal/teams/:id) — it is not this
// admin shell, which is SUPER_ADMIN/ADMIN/FINANCE_ADMIN only.
export function RequireAdminAuth({ children }: { children: React.ReactNode }) {
  const { person, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isAdmin = person?.roles.some((role) => ADMIN_ROLES.includes(role)) ?? false;

  useEffect(() => {
    if (isLoading) return;
    if (!person) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (!isAdmin) {
      router.replace(person.staffSetupRequired ? '/portal/settings?secure=1' : '/portal');
    }
  }, [isLoading, person, isAdmin, pathname, router]);

  if (isLoading || !person || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Loading admin portal" />
      </div>
    );
  }

  return <>{children}</>;
}
