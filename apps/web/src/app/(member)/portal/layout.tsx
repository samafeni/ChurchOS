import { AuthProvider } from '@/lib/auth-context';
import { IdleGuard } from '@/components/auth/IdleGuard';
import { ChatWidget } from '@/components/assistant/ChatWidget';
import { RequireAuth } from '@/components/portal/RequireAuth';
import { PortalShell } from '@/components/layout/SideShell';

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <RequireAuth>
        <PortalShell>{children}</PortalShell>
        <ChatWidget compact />
        <IdleGuard />
      </RequireAuth>
    </AuthProvider>
  );
}
