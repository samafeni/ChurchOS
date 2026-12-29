import { AuthProvider } from '@/lib/auth-context';

export const metadata = { title: 'Worker check-in — RCCG Carlisle Prayer Chapel' };

export default function CheckinLayout({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
