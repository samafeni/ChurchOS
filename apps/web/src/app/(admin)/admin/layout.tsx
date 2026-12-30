import { AuthProvider } from '@/lib/auth-context';
import { IdleGuard } from '@/components/auth/IdleGuard';
import { RequireAdminAuth } from '@/components/admin/RequireAdminAuth';
import { AdminShell } from '@/components/layout/SideShell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RequireAdminAuth>
        <AdminShell>{children}</AdminShell>
        <IdleGuard />
      </RequireAdminAuth>
    </AuthProvider>
  );
}
