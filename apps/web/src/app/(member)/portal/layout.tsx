// Session/role gate lands here in Phase 6 (Authentication) — this layout
// currently renders unguarded and must not be treated as protected yet.
export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-gray-50">{children}</div>;
}
