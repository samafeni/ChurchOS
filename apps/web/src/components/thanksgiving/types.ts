export interface Sunday { sunday: string; label: string; booked: number }
export interface Booking { id: string; sunday: string; label: string; familyName: string; contactName: string | null; phone: string | null; email: string | null; familyId?: string | null; reason: string; note: string | null; source: string; createdAt: string }
export const familyLabel = (n: string) => {
  const x = n.trim().replace(/^the\s+/i, '');
  const neat = x === x.toUpperCase() && /[A-Z]{2}/.test(x) ? x.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()) : x;
  return /famil(y|ies)$/i.test(neat) ? neat : `${neat} family`;
};
export const REASONS: [string, string][] = [
  ['NEW_YEAR', 'New Year thanksgiving'],
  ['BIRTHDAY', 'Birthday thanksgiving'],
  ['WEDDING_ANNIVERSARY', 'Wedding anniversary'],
  ['OTHER', 'Other'],
];
export const reasonLabel = (reason: string, note: string | null) => {
  const r = REASONS.find(([k]) => k === reason);
  if (!r || reason === 'OTHER') return note?.trim() || 'Other';
  return note?.trim() ? `${r[1]} (${note.trim()})` : r[1];
};
export const SOURCE: Record<string, string> = { WHATSAPP: 'WhatsApp', WEBCHAT: 'Website chat', PORTAL: 'Portal', STAFF: 'Added by staff' };
