export interface Sunday { sunday: string; label: string; booked: number }
export interface Booking { id: string; sunday: string; label: string; familyName: string; contactName: string | null; phone: string | null; email: string | null; note: string | null; source: string; createdAt: string }
export const familyLabel = (n: string) => {
  const x = n.trim().replace(/^the\s+/i, '');
  return /famil(y|ies)$/i.test(x) ? x : `${x} family`;
};
export const SOURCE: Record<string, string> = { WHATSAPP: 'WhatsApp', WEBCHAT: 'Website chat', PORTAL: 'Portal', STAFF: 'Added by staff' };
