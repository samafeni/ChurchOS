import { AuthProvider } from '@/lib/auth-context';
import { RequireAdminAuth } from '@/components/admin/RequireAdminAuth';
import { AdminShell } from '@/components/admin/AdminShell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RequireAdminAuth>
        <AdminShell>{children}</AdminShell>
      </RequireAdminAuth>
    </AuthProvider>
  );
}
