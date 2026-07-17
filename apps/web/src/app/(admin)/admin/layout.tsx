// Session/role gate (ADMIN, SUPER_ADMIN, FINANCE_ADMIN, TEAM_HOD scoping) lands
// here in Phase 6 (Authentication) — unguarded for now.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-gray-50">{children}</div>;
}
