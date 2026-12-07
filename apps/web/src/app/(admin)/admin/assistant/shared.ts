export type ConvoStatus = 'OPEN' | 'NEEDS_HUMAN' | 'HUMAN' | 'OPTED_OUT';
export type Reason = 'SAFEGUARDING' | 'ASKED_FOR_PERSON' | 'MONEY' | 'COMPLAINT' | 'ENQUIRY' | 'OTHER';

export const STATUS: Record<ConvoStatus, { label: string; tone: 'green' | 'gold' | 'navy' | 'neutral' }> = {
  OPEN: { label: 'Assistant answering', tone: 'green' },
  NEEDS_HUMAN: { label: 'Needs a person', tone: 'gold' },
  HUMAN: { label: 'Staff replying', tone: 'navy' },
  OPTED_OUT: { label: 'Opted out', tone: 'neutral' },
};

export const REASON: Record<Reason, string> = {
  SAFEGUARDING: 'Urgent: pastoral / safeguarding',
  ASKED_FOR_PERSON: 'Asked for a person',
  MONEY: 'Money / giving',
  COMPLAINT: 'Complaint',
  ENQUIRY: 'Enquiry',
  OTHER: 'Needs a person',
};

export const TOOL_LABEL: Record<string, string> = {
  get_upcoming_events: 'Looked up events',
  get_latest_sermons: 'Looked up sermons',
  get_free_appointment_slots: 'Checked free times',
  request_appointment: 'Held an appointment',
  send_prayer_request: 'Sent a prayer request',
  plan_a_visit: 'Registered a visitor',
  hand_over_to_person: 'Handed to staff',
  save_contact_details: 'Saved contact details',
};

export function whenLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  return today ? time : `${d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/London' })} ${time}`;
}

// Where a conversation happens: WhatsApp numbers start with +, website chats with web-.
export const channelLabel = (phone: string) => (phone.startsWith('web-') ? 'Website chat' : phone.startsWith('+') ? `WhatsApp ${phone}` : 'Staff test');

// "Today", "Yesterday" or "Monday 07/12/2026" for grouping chats by day (UK time).
export function dayLabel(iso: string): string {
  const fmt = (d: Date) => d.toLocaleDateString('en-GB', { timeZone: 'Europe/London' });
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (fmt(d) === fmt(today)) return 'Today';
  if (fmt(d) === fmt(yesterday)) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/London' });
}
