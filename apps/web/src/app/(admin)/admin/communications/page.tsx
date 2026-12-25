'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Container, Card, CardHeader, CardBody, Input, Select, Textarea, Button, Badge, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';
import type { PersonSummary } from '@churchos/shared-types';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/services/api-client';

type Scope = 'EVERYONE' | 'TEAM' | 'SEGMENT' | 'INDIVIDUAL';

interface BroadcastRow {
  id: string;
  scope: string;
  channel: string;
  subject: string | null;
  sentAt: string | null;
  createdAt: string;
  _count: { recipients: number };
}

interface BroadcastDetail extends BroadcastRow {
  body: string;
  recipients: { id: string; status: string; person: { firstName: string; lastName: string; email: string | null; phone: string | null } | null }[];
}

interface Template {
  key: string;
  channel: string;
  subject: string | null;
  body: string;
  isDefault: boolean;
}

interface Team {
  id: string;
  name: string;
}

const SCOPE_OPTIONS = [
  { value: 'EVERYONE', label: 'Everyone' },
  { value: 'TEAM', label: 'A fellowship or department' },
  { value: 'SEGMENT', label: 'Filtered Segment' },
  { value: 'INDIVIDUAL', label: 'Individual(s)' },
];

const CHANNEL_OPTIONS = [
  { value: 'PORTAL', label: 'Portal (in-app)' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'SMS', label: 'Text message' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'ALL', label: 'Everything: email, portal and text' },
];

// Plain names and help for the templates people are likely to edit.
const TEMPLATE_INFO: Record<string, { label: string; help: string }> = {
  'greeting.birthday.email': { label: 'Birthday: email to the celebrant', help: '{{firstName}} is replaced with their first name.' },
  'greeting.birthday.sms': { label: 'Birthday: text to the celebrant', help: '{{firstName}} = their first name. Keep under about 300 characters.' },
  'greeting.birthday.whatsapp': { label: 'Birthday: WhatsApp to the celebrant', help: 'Sent once WhatsApp is approved. Changing it later needs Meta to approve the new wording.' },
  'greeting.wedding-anniversary.email': { label: 'Wedding anniversary: email to the celebrant', help: '{{firstName}} is replaced with their first name.' },
  'greeting.wedding-anniversary.sms': { label: 'Wedding anniversary: text to the celebrant', help: '{{firstName}} = their first name. Keep under about 300 characters.' },
  'greeting.wedding-anniversary.whatsapp': { label: 'Wedding anniversary: WhatsApp to the celebrant', help: 'Sent once WhatsApp is approved. Changing it later needs Meta to approve the new wording.' },
  'greeting.church-family.email': { label: 'Celebrations: email to the church family', help: '{{firstName}} = the reader, {{list}} = today’s celebrants, {{date}} = today, {{settingsLink}} = their settings page.' },
  'greeting.community.whatsapp': { label: 'Celebrations: message for the WhatsApp community', help: 'Sent to the pastors each morning to forward. {{list}} = today’s celebrants, {{date}} = today. *bold* and _italics_ work in WhatsApp.' },
  'reminder.sunday.community': { label: 'Reminders: Sunday post for the WhatsApp community', help: 'Sent to the community admins on Saturday evening to forward. {{site}} = the website.' },
  'reminder.midweek.community': { label: 'Reminders: midweek post for the WhatsApp community', help: 'Sent to the community admins on Wednesday afternoon to forward. {{teamsLink}} = the Teams link.' },
  'greeting.pastors-digest.email': { label: 'Celebrations: morning list for the pastors', help: '{{date}}, {{list}} and {{community}} (the WhatsApp message with a share link).' },
};
const CHANNEL_LABEL: Record<string, string> = { EMAIL: 'Email', SMS: 'Text', PORTAL: 'Portal', WHATSAPP: 'WhatsApp' };

function TemplateBody({ template }: { template: Template }) {
  const [len, setLen] = useState(template.body.length);
  return (
    <>
      <Textarea name="body" label="Message" rows={template.channel === 'SMS' ? 4 : 12} defaultValue={template.body} required onChange={(e) => setLen(e.target.value.length)} />
      {template.channel === 'SMS' && <p className={`-mt-2 text-sm ${len > 300 ? 'text-red-700' : 'text-ink-soft'}`}>{len} characters{len > 300 ? ': too long, it will be cut' : ''}</p>}
    </>
  );
}

const STATUS_SEGMENT_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'VISITOR', label: 'Visitor' },
  { value: 'FIRST_TIMER', label: 'First Timer' },
  { value: 'MEMBER', label: 'Member' },
  { value: 'WORKER', label: 'Worker' },
  { value: 'MINISTER', label: 'Minister' },
  { value: 'LEADER', label: 'Leader' },
];

const PASTORAL_SEGMENT_OPTIONS = [
  { value: '', label: 'Any pastoral status' },
  { value: 'ENGAGED', label: 'Engaged' },
  { value: 'NEW', label: 'New' },
  { value: 'NEEDS_ATTENTION', label: 'Needs Attention' },
  { value: 'AT_RISK', label: 'At Risk' },
];

export default function AdminCommunicationsPage() {
  const toast = useToast();
  const { portalFetch } = usePortalApi();
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<BroadcastDetail | null>(null);

  async function toggleBroadcast(id: string) {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    try {
      setDetail(await portalFetch<BroadcastDetail>(`/communications/broadcasts/${id}`));
    } catch {
      setOpenId(null);
    }
  }
  const [broadcasts, setBroadcasts] = useState<BroadcastRow[] | null>(null);
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [scope, setScope] = useState<Scope>('EVERYONE');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PersonSummary[]>([]);
  const [selectedPeople, setSelectedPeople] = useState<PersonSummary[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [sent, setSent] = useState(false);
  const [smsOn, setSmsOn] = useState(false);
  const [waOn, setWaOn] = useState(false);
  const [channel, setChannel] = useState('PORTAL');

  const load = useCallback(async () => {
    const [broadcastData, templateData, teamData, channels] = await Promise.all([
      portalFetch<BroadcastRow[]>('/communications/broadcasts'),
      portalFetch<Template[]>('/communications/templates'),
      portalFetch<Team[]>('/ministry-teams'),
      portalFetch<{ sms: boolean; whatsapp?: boolean }>('/communications/channels').catch(() => ({ sms: false, whatsapp: false })),
    ]);
    setSmsOn(channels.sms);
    setWaOn(Boolean(channels.whatsapp));
    setBroadcasts(broadcastData);
    setTemplates(templateData);
    setTeams(teamData);
  }, [portalFetch]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSearch() {
    if (!searchQuery.trim()) return;
    const result = await portalFetch<{ data: PersonSummary[] }>(`/people?q=${encodeURIComponent(searchQuery)}&limit=5`);
    setSearchResults(result.data);
  }

  function addPerson(person: PersonSummary) {
    setSelectedPeople((prev) => (prev.some((p) => p.id === person.id) ? prev : [...prev, person]));
    setSearchResults([]);
    setSearchQuery('');
  }

  function removePerson(id: string) {
    setSelectedPeople((prev) => prev.filter((p) => p.id !== id));
  }

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSent(false);
    const form = event.currentTarget;
    const formData = new FormData(form);

    const body: Record<string, unknown> = {
      scope,
      channel: formData.get('channel'),
      subject: formData.get('subject') || undefined,
      body: formData.get('bodyText'),
    };
    if (scope === 'TEAM') body.teamId = formData.get('teamId');
    if (scope === 'SEGMENT') {
      body.segmentFilter = {
        status: formData.get('segmentStatus') || undefined,
        pastoralStatus: formData.get('segmentPastoralStatus') || undefined,
      };
    }
    if (scope === 'INDIVIDUAL') body.personIds = selectedPeople.map((p) => p.id);

    try {
      await portalFetch('/communications/broadcasts', { method: 'POST', body: JSON.stringify(body) });
    } catch (err) {
      toast(err instanceof ApiError && err.detail ? err.detail : 'The message was not sent. Please try again.', 'error');
      return;
    }
    toast('Message sent.');
    form.reset();
    setSelectedPeople([]);
    setSent(true);
    await load();
  }

  async function handleTemplateSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTemplate) return;
    const formData = new FormData(event.currentTarget);
    await portalFetch(`/communications/templates/${editingTemplate.key}`, {
      method: 'PATCH',
      body: JSON.stringify({ subject: formData.get('subject') || undefined, body: formData.get('body') }),
    });
    setEditingTemplate(null);
    await load();
  }

  if (!broadcasts || !templates || !teams) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading communications" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Communications</h1>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Send a Broadcast</h2>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSend} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Send to"
                options={SCOPE_OPTIONS}
                value={scope}
                onChange={(e) => setScope(e.target.value as Scope)}
              />
              <Select
                name="channel"
                label="Channel"
                options={(smsOn ? CHANNEL_OPTIONS : CHANNEL_OPTIONS.filter((o) => o.value !== 'SMS').map((o) => (o.value === 'ALL' ? { ...o, label: 'Everything: email and portal (texts not switched on yet)' } : o))).map((o) =>
                  o.value === 'WHATSAPP' && !waOn ? { ...o, label: 'WhatsApp (waiting for Meta to approve)', disabled: true } : o,
                )}
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
              />
            </div>

            {channel === 'WHATSAPP' && <p className="-mt-2 text-sm text-ink-soft">Sent from the church WhatsApp number as &ldquo;Hello [first name], here is a message from RCCG Carlisle Prayer Chapel: [your message]&rdquo;. Goes to members with a mobile who haven&apos;t switched WhatsApp messages off; line breaks become &ldquo;·&rdquo;.</p>}
            {smsOn && (channel === 'SMS' || channel === 'ALL') && <p className="-mt-2 text-sm text-ink-soft">Texts come from &ldquo;RCCGCPC&rdquo;, are cut at about 250 characters and cost a few pence each. Members can switch texts off in Settings.</p>}

            {scope === 'TEAM' && (
              <Select name="teamId" label="Fellowship or department" options={teams.map((t) => ({ value: t.id, label: t.name }))} required />
            )}

            {scope === 'SEGMENT' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select name="segmentStatus" label="Status" options={STATUS_SEGMENT_OPTIONS} />
                <Select name="segmentPastoralStatus" label="Pastoral status" options={PASTORAL_SEGMENT_OPTIONS} />
              </div>
            )}

            {scope === 'INDIVIDUAL' && (
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      label="Find people to add"
                      placeholder="Search by name or email"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    />
                  </div>
                  <div className="self-end">
                    <Button type="button" intent="secondary" onClick={handleSearch}>Search</Button>
                  </div>
                </div>
                {searchResults.length > 0 && (
                  <ul className="flex flex-col gap-2">
                    {searchResults.map((result) => (
                      <li key={result.id} className="flex items-center justify-between rounded-md border border-ink/10 p-2">
                        <span className="text-sm text-ink">{result.firstName} {result.lastName} · {result.email}</span>
                        <Button size="sm" onClick={() => addPerson(result)}>Add</Button>
                      </li>
                    ))}
                  </ul>
                )}
                {selectedPeople.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedPeople.map((person) => (
                      <Badge key={person.id} tone="navy">
                        {person.firstName} {person.lastName}{' '}
                        <button type="button" className="ml-1" onClick={() => removePerson(person.id)}>×</button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            )}

            <Input name="subject" label="Subject (optional)" />
            <Textarea name="bodyText" label="Message" required />

            {sent && <p className="text-sm text-green-700">Sent.</p>}
            <div>
              <Button type="submit">Send Broadcast</Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Broadcast History</h2>
        </CardHeader>
        <CardBody>
          {broadcasts.length === 0 ? (
            <p className="text-sm text-ink-soft">No broadcasts sent yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {broadcasts.map((broadcast) => (
                <li key={broadcast.id} className="rounded-md border border-ink/10 text-sm">
                  <button
                    type="button"
                    onClick={() => toggleBroadcast(broadcast.id)}
                    aria-expanded={openId === broadcast.id}
                    className="flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-ink/[0.03]"
                  >
                    <div>
                      <p className="font-medium text-ink">{broadcast.subject ?? '(No subject)'}</p>
                      <p className="text-ink-soft">
                        {broadcast.scope} · {broadcast.channel} · {broadcast._count.recipients} recipients · {formatDate(broadcast.createdAt)}
                      </p>
                    </div>
                    <span className="flex items-center gap-3">
                      <Badge tone={broadcast.sentAt ? 'green' : 'gold'}>{broadcast.sentAt ? 'Sent' : 'Queued'}</Badge>
                      <span className="text-[13px] font-semibold text-navy">{openId === broadcast.id ? 'Hide' : 'Read'}</span>
                    </span>
                  </button>
                  {openId === broadcast.id && (
                    <div className="border-t border-ink/10 p-4">
                      {!detail ? (
                        <Spinner label="Loading message" />
                      ) : (
                        <>
                          <p className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">Message</p>
                          <p className="mt-1 whitespace-pre-wrap rounded-md bg-ink/[0.03] p-3 text-[15px] leading-relaxed text-ink">{detail.body}</p>
                          <p className="mt-4 text-[13px] font-semibold uppercase tracking-wider text-ink-soft">Sent to</p>
                          <ul className="mt-1 flex flex-col gap-1">
                            {detail.recipients.map((r) => (
                              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                                <span className="text-ink">
                                  {r.person ? `${r.person.firstName} ${r.person.lastName}` : 'Removed person'}
                                  <span className="text-ink-soft">
                                    {broadcast.channel === 'EMAIL' && r.person?.email ? ` · ${r.person.email}` : ''}
                                    {(broadcast.channel === 'SMS' || broadcast.channel === 'WHATSAPP') && r.person?.phone ? ` · ${r.person.phone}` : ''}
                                  </span>
                                </span>
                                <span className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">{r.status.toLowerCase()}</span>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Templates</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-3">
          {templates.map((template) => (
            <div key={template.key} className="rounded-md border border-ink/10 p-3">
              {editingTemplate?.key === template.key ? (
                <form onSubmit={handleTemplateSave} className="flex flex-col gap-3">
                  <p className="text-sm font-medium text-ink">{TEMPLATE_INFO[template.key]?.label ?? template.key}</p>
                  {TEMPLATE_INFO[template.key] && <p className="-mt-2 text-sm text-ink-soft">{TEMPLATE_INFO[template.key].help}</p>}
                  {template.channel === 'EMAIL' || template.channel === 'PORTAL' ? (
                    <Input name="subject" label="Subject" defaultValue={template.subject ?? ''} />
                  ) : (
                    <input type="hidden" name="subject" value="" />
                  )}
                  <TemplateBody template={template} />
                  <div className="flex gap-2">
                    <Button type="submit" size="sm">Save</Button>
                    <Button type="button" intent="secondary" size="sm" onClick={() => setEditingTemplate(null)}>Cancel</Button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-ink">{TEMPLATE_INFO[template.key]?.label ?? template.key}</p>
                    <p className="text-sm text-ink-soft">{CHANNEL_LABEL[template.channel] ?? template.channel}{template.isDefault ? ' · built-in wording' : ' · edited'}</p>
                  </div>
                  <Button size="sm" intent="secondary" onClick={() => setEditingTemplate(template)}>Edit</Button>
                </div>
              )}
            </div>
          ))}
        </CardBody>
      </Card>
    </Container>
  );
}
