import { AuthProvider } from '@/lib/auth-context';
import { RequireAuth } from '@/components/portal/RequireAuth';
import { PortalHeader } from '@/components/portal/PortalHeader';

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RequireAuth>
        <div className="min-h-screen bg-paper">
          <PortalHeader />
          {children}
        </div>
      </RequireAuth>
    </AuthProvider>
  );
}
