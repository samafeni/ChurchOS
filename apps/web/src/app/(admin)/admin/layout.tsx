import { AuthProvider } from '@/lib/auth-context';
import { RequireAdminAuth } from '@/components/admin/RequireAdminAuth';
import { AdminHeader } from '@/components/admin/AdminHeader';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RequireAdminAuth>
        <div className="min-h-screen bg-paper">
          <AdminHeader />
          {children}
        </div>
      </RequireAdminAuth>
    </AuthProvider>
  );
}
