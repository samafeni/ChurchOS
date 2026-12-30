import { church } from '@churchos/church-config';
import { AuthProvider } from '@/lib/auth-context';

export const metadata = { title: `Worker check-in — ${church.name}` };

export default function CheckinLayout({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
