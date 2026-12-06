import { AuthProvider } from '@/lib/auth-context';
import { RequireAuth } from '@/components/portal/RequireAuth';
import { PortalShell } from '@/components/layout/SideShell';

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RequireAuth>
        <PortalShell>{children}</PortalShell>
      </RequireAuth>
    </AuthProvider>
  );
}
