import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { CHURCH_TEAMS_LINK } from '../ministry-teams/ministry-teams.service';

export const TEAMS_SERVICE_NAME = 'Midweek service (Teams)';

export interface TeamsAttendee {
  identity?: { id?: string | null; displayName?: string | null } | null;
  emailAddress?: string | null;
  totalAttendanceInSeconds?: number | null;
}
export interface ChurchPerson {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  gender: string | null;
  dateOfBirth: Date | null;
}
export interface TeamsCount {
  men: number;
  women: number;
  teens: number;
  children: number;
  unidentified: number;
  total: number;
  matched: number;
}

const norm = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Titles people often put in their Teams name. Used only when the person isn't
// in our records; anything else is counted but left unidentified (we don't
// guess from first names).
const FEMALE_TITLES = ['sis', 'sister', 'mrs', 'miss', 'ms', 'madam', 'mummy', 'mum', 'deaconess', 'lady'];
const MALE_TITLES = ['bro', 'brother', 'mr', 'sir', 'daddy', 'dad', 'deacon'];
const TITLES = [...FEMALE_TITLES, ...MALE_TITLES, 'pastor', 'pst', 'rev', 'dr', 'evang', 'elder', 'minister'];

function stripTitles(words: string[]) {
  let i = 0;
  while (i < words.length - 1 && TITLES.includes(words[i].replace(/\.$/, ''))) i++;
  return words.slice(i);
}

function ageOn(dob: Date, at: Date) {
  let age = at.getUTCFullYear() - dob.getUTCFullYear();
  const m = at.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && at.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

/**
 * Turns a Teams attendance report into a head-count. Everyone who joined is
 * counted once. People found in our records (by email, then by full name)
 * are counted by age and gender; others count as men or women only when
 * their Teams name carries a title (Bro, Sis, Mrs…), otherwise unidentified.
 */
export function countTeamsAttendance(records: TeamsAttendee[], people: ChurchPerson[], at: Date): TeamsCount {
  const byEmail = new Map<string, ChurchPerson>();
  const byName = new Map<string, ChurchPerson[]>();
  for (const p of people) {
    if (p.email) byEmail.set(p.email.toLowerCase(), p);
    for (const key of [norm(`${p.firstName} ${p.lastName}`), norm(`${p.lastName} ${p.firstName}`)]) {
      byName.set(key, [...(byName.get(key) ?? []), p]);
    }
  }

  const seen = new Set<string>();
  const counted = new Set<string>();
  const c: TeamsCount = { men: 0, women: 0, teens: 0, children: 0, unidentified: 0, total: 0, matched: 0 };
  for (const r of records) {
    const name = (r.identity?.displayName ?? '').trim();
    const email = (r.emailAddress ?? '').trim().toLowerCase();
    const key = r.identity?.id || email || norm(name) || `anon-${seen.size}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const words = norm(name).split(' ').filter(Boolean);
    const plain = stripTitles(words).join(' ');
    let person = (email && byEmail.get(email)) || undefined;
    if (!person) {
      const hits = byName.get(plain) ?? [];
      if (hits.length === 1) person = hits[0];
    }
    // The same member joining on two devices is one person.
    if (person) {
      if (counted.has(person.id)) continue;
      counted.add(person.id);
    }
    c.total++;
    if (person) {
      c.matched++;
      const age = person.dateOfBirth ? ageOn(person.dateOfBirth, at) : null;
      if (age !== null && age < 13) c.children++;
      else if (age !== null && age < 18) c.teens++;
      else if (person.gender === 'MALE') c.men++;
      else if (person.gender === 'FEMALE') c.women++;
      else c.unidentified++;
      continue;
    }
    const first = (words[0] ?? '').replace(/\.$/, '');
    if (FEMALE_TITLES.includes(first)) c.women++;
    else if (MALE_TITLES.includes(first)) c.men++;
    else c.unidentified++;
  }
  return c;
}

interface GraphList<T> {
  value: T[];
  '@odata.nextLink'?: string;
}
interface AttendanceReport {
  id: string;
  meetingStartDateTime: string;
  meetingEndDateTime: string;
  totalParticipantCount?: number;
}

/**
 * Final attendance for the midweek Teams meeting, read from Microsoft Graph
 * (the meeting's attendance report) and checked against our records.
 * Needs the app registration to have OnlineMeetings.Read.All and
 * OnlineMeetingArtifact.Read.All (application) plus a Teams application
 * access policy for the organiser's mailbox.
 */
/** The application permissions inside a Microsoft access token (its "roles" claim). */
export function tokenRoles(token: string): string[] {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')) as { roles?: string[] };
    return payload.roles ?? [];
  } catch {
    return [];
  }
}

/** Reports for meetings starting before this UK hour are other calls on the same link. */
export const MIDWEEK_FROM_HOUR = 17;

@Injectable()
export class TeamsAttendanceService {
  private readonly logger = new Logger(TeamsAttendanceService.name);
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  get organizer(): string {
    return this.organizers[0] ?? '';
  }

  /** TEAMS_MEETING_ORGANIZER may list several accounts (comma-separated); the one that owns the meeting is used. */
  get organizers(): string[] {
    const raw = this.config.get<string>('teamsOrganizer') || this.config.get<string>('graph.sender') || '';
    return raw.split(',').map((x) => x.trim()).filter(Boolean);
  }

  private found: { user: string; id: string } | null = null;

  get isConfigured(): boolean {
    const g = this.config.get('graph');
    return Boolean(g?.tenantId && g?.clientId && g?.clientSecret && this.organizer);
  }

  private get joinUrl(): string {
    return this.config.get<string>('churchTeamsLink') || CHURCH_TEAMS_LINK;
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + 60_000) return this.token.value;
    const { tenantId, clientId, clientSecret } = this.config.get('graph');
    const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' }),
    });
    if (!res.ok) throw new Error(`token request failed (${res.status})`);
    const json = (await res.json()) as { access_token: string; expires_in: number };
    this.token = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
    return json.access_token;
  }

  private async graph<T>(path: string): Promise<T> {
    const token = await this.accessToken();
    const url = path.startsWith('https://') ? path : `https://graph.microsoft.com/v1.0${path}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      // Keep Microsoft's own reason (and which permissions our token carries)
      // in the logs, so a refusal says exactly what is missing.
      const detail = await res.text().then((t) => {
        try {
          const e = (JSON.parse(t) as { error?: { code?: string; message?: string } }).error;
          return `${e?.code ?? ''} ${e?.message ?? ''}`.trim();
        } catch {
          return t.slice(0, 300);
        }
      }).catch(() => '');
      this.logger.warn(`Graph ${res.status} on ${url.replace(/\?.*$/, '')}: ${detail || 'no detail'} [token roles: ${tokenRoles(token).join(', ') || 'none'}]`);
      if (res.status === 403) throw new Error(`Microsoft has not allowed the portal to read Teams attendance yet (permission or access policy missing). ${detail}`.trim());
      throw new Error(`Teams request failed (${res.status})${detail ? `: ${detail}` : ''}`);
    }
    return (await res.json()) as T;
  }

  private async all<T>(path: string): Promise<T[]> {
    const out: T[] = [];
    let next: string | undefined = path;
    for (let page = 0; next && page < 20; page++) {
      const r: GraphList<T> = await this.graph<GraphList<T>>(next);
      out.push(...r.value);
      next = r['@odata.nextLink'];
    }
    return out;
  }

  /** The organiser and meeting id of the church Teams meeting (tries each listed account). */
  private async meeting(): Promise<{ user: string; id: string }> {
    if (this.found) return this.found;
    let last: Error | null = null;
    for (const org of this.organizers) {
      try {
        const id = await this.meetingIdFor(org);
        this.found = { user: encodeURIComponent(org), id };
        if (this.organizers.length > 1) this.logger.log(`Teams meeting found under organiser ${org}`);
        return this.found;
      } catch (err) {
        last = err as Error;
      }
    }
    throw last ?? new Error('The church Teams meeting was not found for the organiser mailbox.');
  }

  private async meetingIdFor(organizer: string): Promise<string> {
    const user = encodeURIComponent(organizer);
    const link = this.joinUrl;
    const short = link.match(/\/meet\/(\d+)/);
    const filter = short
      ? `joinMeetingIdSettings/joinMeetingId eq '${short[1]}'`
      : `JoinWebUrl eq '${link.replace(/'/g, "''")}'`;
    const r = await this.graph<GraphList<{ id: string }>>(`/users/${user}/onlineMeetings?$filter=${encodeURIComponent(filter)}`);
    if (!r.value.length) throw new Error('The church Teams meeting was not found for the organiser mailbox.');
    return r.value[0].id;
  }

  /**
   * Reads the attendance report for the meeting that ended on `date`
   * (YYYY-MM-DD, UK) and saves it as the midweek attendance. Returns null
   * when no report for that day exists yet.
   */
  async capture(date: string, actorPersonId: string | null = null) {
    if (!this.isConfigured) throw new Error('Microsoft 365 is not set up for Teams attendance.');
    const { user, id } = await this.meeting();
    const reports = await this.all<AttendanceReport>(`/users/${user}/onlineMeetings/${id}/attendanceReports`);
    const ukDate = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date(iso));
    // The same Teams meeting is also used for the 6am Tongues & Declaration
    // call and the Sunday prayer meeting, so only the evening meeting (started
    // from 5pm UK time) counts as the midweek service.
    const ukHour = (iso: string) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hour12: false }).format(new Date(iso))) % 24;
    const sameDay = reports.filter((r) => r.meetingEndDateTime && ukDate(r.meetingEndDateTime) === date && ukHour(r.meetingStartDateTime ?? r.meetingEndDateTime) >= MIDWEEK_FROM_HOUR);
    if (!sameDay.length) return null;

    // A meeting restarted on the same evening produces several reports; one person counts once.
    const records: TeamsAttendee[] = [];
    for (const rep of sameDay) {
      records.push(...(await this.all<TeamsAttendee>(`/users/${user}/onlineMeetings/${id}/attendanceReports/${rep.id}/attendanceRecords`)));
    }
    const people = await this.prisma.person.findMany({
      where: { NOT: { email: { endsWith: '@deleted.invalid' } } },
      select: { id: true, firstName: true, lastName: true, email: true, gender: true, dateOfBirth: true },
    });
    const count = countTeamsAttendance(records, people, new Date(`${date}T12:00:00Z`));

    const settings = await this.prisma.parishSettings.findFirstOrThrow({ select: { parishId: true } });
    const parishId = settings.parishId;
    const day = new Date(`${date}T00:00:00Z`);
    const notes = `From the Teams attendance report: ${count.total} joined, ${count.matched} found in our records, ${count.unidentified} not identified.`;
    const data = { men: count.men, women: count.women, teens: count.teens, children: count.children, unidentified: count.unidentified, total: count.total, notes, enteredById: actorPersonId };
    const record = await this.prisma.attendanceRecord.upsert({
      where: { parishId_date_service: { parishId, date: day, service: TEAMS_SERVICE_NAME } },
      create: { parishId, date: day, service: TEAMS_SERVICE_NAME, ...data },
      update: data,
    });
    await this.prisma.auditLog.create({
      data: { parishId, actorPersonId, action: 'attendance.teams', entityType: 'AttendanceRecord', entityId: record.id, afterJson: { date, ...count } },
    });
    this.logger.log(`Teams attendance ${date}: ${count.total} (${count.unidentified} unidentified)`);
    return { record, count };
  }
}
