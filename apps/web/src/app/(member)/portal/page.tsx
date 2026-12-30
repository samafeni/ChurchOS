'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMinistryNames } from '@/lib/ministry-names';
import { Flame, PlayCircle, HandHeart, Calendar as CalendarIcon, HandCoins, Share2, Phone } from 'lucide-react';
import { Container, Card, CardBody, Badge, Button, buttonVariants, Spinner } from '@/components/ui';
import { useAuth } from '@/lib/auth-context';
import { usePortalApi } from '@/hooks/usePortalApi';
import { churchProfile } from '@/lib/church-profile';
import { QaHomeBanner } from '@/components/qa/QaHomeBanner';
import { ThanksgivingHomeCard } from '@/components/thanksgiving/ThanksgivingHomeCard';
import { AppCard } from '@/components/app/AppCard';
import { ServiceFeedback } from '@/components/qa/ServiceFeedback';
import type { EventSummary } from '@churchos/shared-types';
import { church } from '@churchos/church-config';

interface EnrollmentSummary {
  id: string;
  completedAt: string | null;
  course: { id: string; name: string; lessons: { id: string }[] };
  lessonProgress: { lessonId: string; completedAt: string | null }[];
}

interface NotificationSummary {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
}

interface TeamSummary {
  id: string;
  name: string;
  isHod: boolean;
  kind?: 'DEPARTMENT' | 'FELLOWSHIP' | 'COMMUNITY';
  headLabel?: string;
  isUnitLeader?: boolean;
  isOverseer?: boolean;
  isMember?: boolean;
  myUnit?: string | null;
}

interface ReferralSummary {
  referralCode: string;
  totalReferred: number;
}

export default function DashboardPage() {
  const names = useMinistryNames();
  const { profile, accessToken } = useAuth();
  const { portalFetch } = usePortalApi();

  const [enrollments, setEnrollments] = useState<EnrollmentSummary[] | null>(null);
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [notifications, setNotifications] = useState<NotificationSummary[]>([]);
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [referrals, setReferrals] = useState<ReferralSummary | null>(null);
  const [needsDetails, setNeedsDetails] = useState(false);

  useEffect(() => {
    (async () => {
      const [enrollmentData, eventData, notificationData, teamData, referralData] = await Promise.all([
        portalFetch<EnrollmentSummary[]>('/training/enrollments/me'),
        portalFetch<EventSummary[]>('/events?limit=2'),
        portalFetch<NotificationSummary[]>('/notifications/me?unreadOnly=true'),
        portalFetch<TeamSummary[]>('/ministry-teams'),
        portalFetch<ReferralSummary>('/referrals/me'),
      ]);
      setEnrollments(enrollmentData);
      setEvents(eventData);
      setNotifications(notificationData.slice(0, 3));
      setTeams(teamData);
      setReferrals(referralData);
      // Male/Female and marital status are required (fellowship placement).
      portalFetch<{ gender?: string; maritalStatus?: string | null }>('/people/me')
        .then((me) => setNeedsDetails(!me.gender || me.gender === 'NOT_SPECIFIED' || !me.maritalStatus))
        .catch(() => undefined);
    })();
  }, [portalFetch]);

  if (!profile || enrollments === null) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading dashboard" />
      </Container>
    );
  }

  const activeEnrollment = enrollments.find((e) => !e.completedAt);
  const memberSince = new Date(profile.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  async function shareReferralLink() {
    if (!referrals) return;
    const url = `${church.siteUrl}/im-new?ref=${referrals.referralCode}`;
    const shareData = { title: `Join me at ${church.name}`, url };
    if (navigator.share) {
      await navigator.share(shareData).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url);
    }
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <QaHomeBanner />
      <ThanksgivingHomeCard />
      <AppCard compact />
      <ServiceFeedback token={accessToken} compact />
      {needsDetails && (
        <div className="rounded-lg border border-gold-300 bg-gold-50 px-4 py-3 text-[15px] text-ink" role="status">
          Please add whether you are male or female and your marital status, so we can welcome you into the right fellowship.{' '}
          <Link href="/portal/profile" className="font-semibold text-navy underline">Update my profile</Link>
        </div>
      )}
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink">Welcome back, {profile.firstName}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Member since {memberSince}
          {profile.trainingStreak > 0 && (
            <span className="ml-3 inline-flex items-center gap-1 text-gold-700">
              <Flame className="h-4 w-4" /> {profile.trainingStreak} day streak
            </span>
          )}
        </p>
      </div>

      {!profile.phone && (
        <Link
          href="/portal/profile"
          className="flex items-center gap-3 rounded-2xl border border-brass/40 bg-brass/10 px-4 py-3 text-[16px] text-midnight hover:bg-brass/15"
        >
          <Phone className="h-5 w-5 shrink-0 text-brass" aria-hidden />
          <span>
            <strong>Add your phone number</strong> so the church can keep in touch with you.
          </span>
        </Link>
      )}

      {/* Progress card — active course, or a Foundation Class prompt */}
      <Card>
        <CardBody>
          {activeEnrollment ? (
            <div>
              <p className="font-display text-lg font-semibold text-ink">{activeEnrollment.course.name}</p>
              {(() => {
                const total = activeEnrollment.course.lessons.length;
                const done = activeEnrollment.lessonProgress.filter((p) => p.completedAt).length;
                const percent = total > 0 ? Math.round((done / total) * 100) : 0;
                return (
                  <>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-50">
                      <div className="h-full bg-navy" style={{ width: `${percent}%` }} />
                    </div>
                    <p className="mt-1 text-sm text-ink-soft">{percent}% complete</p>
                  </>
                );
              })()}
              <Link href="/portal/training" className={buttonVariants({ intent: 'secondary', size: 'sm', className: 'mt-3' })}>
                Continue
              </Link>
            </div>
          ) : (
            <div>
              <p className="font-display text-lg font-semibold text-ink">Start Foundation Class</p>
              <p className="mt-1 text-sm text-ink-soft">The starting point for every member&apos;s journey with us.</p>
              <Link href="/portal/training" className={buttonVariants({ intent: 'accent', size: 'sm', className: 'mt-3' })}>
                Get Started
              </Link>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { href: '/portal/sermons', label: 'Sermons', icon: PlayCircle },
          { href: '/portal/prayer', label: 'Prayer', icon: HandHeart },
          { href: '/events', label: 'Events', icon: CalendarIcon },
          { href: '/portal/give', label: 'Give', icon: HandCoins },
        ].map((action) => (
          <Link key={action.href} href={action.href}>
            <Card className="flex flex-col items-center gap-2 p-4 text-center transition-shadow hover:shadow-md">
              <action.icon className="h-6 w-6 text-navy" />
              <span className="text-sm font-medium text-ink">{action.label}</span>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {/* Upcoming events */}
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Upcoming Events</h2>
          <div className="flex flex-col gap-3">
            {events.length === 0 ? (
              <p className="text-sm text-ink-soft">Nothing on the calendar yet.</p>
            ) : (
              events.map((event) => (
                <Card key={event.id}>
                  <CardBody className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-ink">{event.title}</p>
                      <p className="text-sm text-ink-soft">
                        {new Date(event.startsAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                      </p>
                    </div>
                    <Link href={`/events/${event.id}`} className="text-sm font-medium text-navy hover:underline">
                      View
                    </Link>
                  </CardBody>
                </Card>
              ))
            )}
          </div>
        </section>

        {/* Notifications */}
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Notifications</h2>
          <div className="flex flex-col gap-3">
            {notifications.length === 0 ? (
              <p className="text-sm text-ink-soft">You&apos;re all caught up.</p>
            ) : (
              notifications.map((n) => (
                <Card key={n.id}>
                  <CardBody>
                    <p className="font-medium text-ink">{n.title}</p>
                    <p className="text-sm text-ink-soft">{n.body}</p>
                  </CardBody>
                </Card>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Fellowships and departments, shown separately */}
      {([
        [`Groups I oversee (${names.minister})`, teams.filter((t) => t.isOverseer)],
        ['My fellowships', teams.filter((t) => t.kind === 'FELLOWSHIP' && t.isMember !== false)],
        ['My departments', teams.filter((t) => t.kind === 'DEPARTMENT' && t.isMember !== false)],
        [`My ${names.community.toLowerCase()}`, teams.filter((t) => t.kind === 'COMMUNITY' && t.isMember !== false)],
      ] as const).map(([title, list]) =>
        list.length > 0 ? (
          <section key={title}>
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">{title}</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {list.map((team) => (
                <Card key={team.id}>
                  <CardBody className="flex flex-col gap-2">
                    <p className="font-medium text-ink">{team.name}</p>
                    <div className="flex flex-wrap gap-2">
                      {team.isOverseer && <Badge tone="gold">{names.minister}</Badge>}
                      {team.isHod && <Badge tone="gold">{team.headLabel ?? 'HOD'}</Badge>}
                      {team.isUnitLeader && team.myUnit && <Badge tone="green">{team.myUnit} leader</Badge>}
                    </div>
                    <Link href={`/portal/teams/${team.id}`} className="text-sm font-medium text-navy hover:underline">
                      Open
                    </Link>
                  </CardBody>
                </Card>
              ))}
            </div>
          </section>
        ) : null,
      )}

      {/* WhatsApp + referral share */}
      <Card>
        <CardBody className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium text-ink">Invite someone to church</p>
            <p className="text-sm text-ink-soft">
              {referrals?.totalReferred ?? 0} people have joined through your invitation
            </p>
          </div>
          <div className="flex gap-2">
            {churchProfile.whatsappCommunityLink ? (
              <a href={churchProfile.whatsappCommunityLink} target="_blank" rel="noopener noreferrer" className={buttonVariants({ intent: 'secondary', size: 'sm' })}>
                WhatsApp
              </a>
            ) : null}
            <Button intent="primary" size="sm" onClick={shareReferralLink}>
              <Share2 className="h-4 w-4" /> Share
            </Button>
          </div>
        </CardBody>
      </Card>
    </Container>
  );
}
