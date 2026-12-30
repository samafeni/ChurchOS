import { AppointmentMode, WaHandoverReason } from '@prisma/client';
import type { ToolSpec } from './claude.client';

// The actions the Pastor's Assistant can take. Each one is small, does one
// real thing in ChurchOS, and returns a short plain-text result for the AI.
export const TOOLS: ToolSpec[] = [
  {
    name: 'get_upcoming_events',
    description: 'List the next church events and services (date, time, place, online link). Use before answering "what\'s on" or event questions.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'get_latest_sermons',
    description: 'List the most recent sermons with links to watch.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'get_free_appointment_slots',
    description: "List Pastor Sam's free appointment times for the next four weeks (UK time). Always call this before offering times; never invent times.",
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'request_appointment',
    description:
      'Hold an appointment with the pastor at one of the free times. It stays a request until the pastor confirms; the person is told on WhatsApp. Only call once you have their full name, the exact slot (startsAt from get_free_appointment_slots), in person or online, and a short reason (optional).',
    input_schema: {
      type: 'object',
      properties: {
        startsAt: { type: 'string', description: 'The startsAt value of the chosen slot, exactly as returned' },
        mode: { type: 'string', enum: ['IN_PERSON', 'ONLINE'] },
        fullName: { type: 'string' },
        email: { type: 'string', description: 'Optional, for a calendar invite' },
        reason: { type: 'string', description: 'Optional, short and private' },
        phone: { type: 'string', description: 'Their mobile number. Only needed on the website chat (on WhatsApp it is already known).' },
      },
      required: ['startsAt', 'mode', 'fullName'],
    },
  },
  {
    name: 'send_prayer_request',
    description: 'Pass a prayer request to the prayer team. Ask whether it is urgent and whether it may be shared (anonymously) with the wider prayer team.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        request: { type: 'string' },
        category: { type: 'string', enum: ['Health', 'Family', 'Work', 'Finances', 'Spiritual growth', 'Thanksgiving', 'Other'] },
        urgent: { type: 'boolean' },
        shareWithTeam: { type: 'boolean', description: 'May the prayer team see it (without their name)?' },
        phone: { type: 'string', description: 'Their mobile number. Only needed on the website chat (on WhatsApp it is already known).' },
      },
      required: ['name', 'request', 'category', 'urgent', 'shareWithTeam'],
    },
  },
  {
    name: 'plan_a_visit',
    description:
      'Register someone who would like to visit, so the welcome team expects them and can follow up. Needs first name, surname and email (to send the welcome).',
    input_schema: {
      type: 'object',
      properties: {
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        email: { type: 'string' },
        note: { type: 'string', description: 'e.g. which Sunday, coming with children, needs parking' },
        phone: { type: 'string', description: 'Their mobile number. Only needed on the website chat (on WhatsApp it is already known).' },
      },
      required: ['firstName', 'lastName', 'email'],
    },
  },
  {
    name: 'save_contact_details',
    description:
      'Save the name, email and/or phone number the person has just shared with you, so the church can follow up. Call it as soon as they give any of these (even one). Never invent details.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        email: { type: 'string' },
        phone: { type: 'string', description: 'UK mobile or landline' },
      },
    },
  },
  {
    name: 'set_service_reminders',
    description:
      'Switch WhatsApp service reminders on or off for this person: a message on Saturday evening about Sunday services, and on Wednesday afternoon with the link to the 7pm midweek service on Teams. Only works on WhatsApp. Use when they ask to be reminded (or to stop reminders), or after they accept your offer.',
    input_schema: {
      type: 'object',
      properties: { on: { type: 'boolean', description: 'true to start reminders, false to stop them' } },
      required: ['on'],
    },
  },
  {
    name: 'get_thanksgiving_sundays',
    description:
      'Family thanksgiving: the Sundays from January to March 2027 a family can choose to give thanks in the service, and how many families are already booked on each. Use before booking.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'book_family_thanksgiving',
    description:
      "Put a family down for family thanksgiving on a Sunday between January and March 2027. Ask for the family's surname, which Sunday (offer the list), and the reason: 1. New Year thanksgiving, 2. Birthday thanksgiving, 3. Wedding anniversary, or 4. Other (then ask what for, in a few words). Confirm back the Sunday and family. Booking again for the same family moves them to the new Sunday.",
    input_schema: {
      type: 'object',
      properties: {
        sunday: { type: 'string', description: 'The Sunday as YYYY-MM-DD, from get_thanksgiving_sundays' },
        familyName: { type: 'string', description: 'Family surname, e.g. "Odukoya"' },
        contactName: { type: 'string', description: 'Who is asking (full name), if known' },
        reason: { type: 'string', enum: ['NEW_YEAR', 'BIRTHDAY', 'WEDDING_ANNIVERSARY', 'OTHER'] },
        note: { type: 'string', description: 'For OTHER: what they are thanking God for (required). Otherwise optional, e.g. whose birthday' },
      },
      required: ['sunday', 'familyName', 'reason'],
    },
  },
  {
    name: 'hand_over_to_person',
    description:
      'Pass the conversation to church staff. Use when: they ask for a person/pastor; anything about money problems, giving records or refunds; a complaint; a question you cannot answer from what you know; or any pastoral/safeguarding concern. Write a short summary staff can act on.',
    input_schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', enum: ['SAFEGUARDING', 'ASKED_FOR_PERSON', 'MONEY', 'COMPLAINT', 'ENQUIRY', 'OTHER'] },
        summary: { type: 'string', description: 'Who they are and what they need, in 1-3 sentences' },
      },
      required: ['reason', 'summary'],
    },
  },
];

export interface ToolContext {
  conversationId: string;
  phone: string;
  personId: string | null;
}

export type ToolInput = Record<string, unknown>;

export const asMode = (v: unknown): AppointmentMode => (v === 'ONLINE' ? AppointmentMode.ONLINE : AppointmentMode.IN_PERSON);
export const asReason = (v: unknown): WaHandoverReason =>
  (Object.values(WaHandoverReason) as string[]).includes(String(v)) ? (v as WaHandoverReason) : WaHandoverReason.OTHER;
export const str = (v: unknown, max = 2000): string => String(v ?? '').trim().slice(0, max);
