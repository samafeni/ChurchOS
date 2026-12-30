import { AuthProvider } from '@/lib/auth-context';
import { IdleGuard } from '@/components/auth/IdleGuard';
import { ChatWidget } from '@/components/assistant/ChatWidget';
import { RequireAdminAuth } from '@/components/admin/RequireAdminAuth';
import { AdminShell } from '@/components/layout/SideShell';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RequireAdminAuth>
        <AdminShell>{children}</AdminShell>
        <ChatWidget compact />
        <IdleGuard />
      </RequireAdminAuth>
    </AuthProvider>
  );
}
