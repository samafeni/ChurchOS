'use client';

import { useEffect, useState } from 'react';
import { Star, Share2, MessageCircle, Mail, MessageSquare, Copy, MapPin } from 'lucide-react';
import { Container, Card, CardHeader, CardBody, Button, Spinner, Textarea } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { cn } from '@/lib/utils';
import { churchProfile } from '@/lib/church-profile';

const church = {
  name: churchProfile.name,
  address: churchProfile.address,
  siteUrl: 'https://rccgcarlisle.org',
  sundayServices: ['10:00am Solemn Service', '11:00am Celebration Service'],
};

interface ReferralData {
  referralCode: string;
  totalReferred: number;
  milestones: { milestone: number; achievedAt: string }[];
}

const MILESTONE_LABELS: Record<number, string> = {
  1: 'Your first invitation answered',
  3: 'Personal thank-you from Pastor Afeni',
  5: 'Personal email + church mention',
  10: 'Kingdom Builder badge 🌟 + a personal call',
};

// The member's own words, kept on this device so it's there next time.
const MESSAGE_KEY = 'churchos.invite.message';
const DEFAULT_MESSAGE = `Hi! I'd love you to come to church with me at ${church.name}. ${church.sundayServices.length ? `Join us this Sunday (${church.sundayServices.join(', ')})` : 'Join us this Sunday'}, you'd be very welcome.`;

export default function ReferralsPage() {
  const { portalFetch } = usePortalApi();
  const [data, setData] = useState<ReferralData | null>(null);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MESSAGE_KEY);
      if (saved) setMessage(saved);
    } catch {
      // storage may be unavailable; the default message is fine
    }
  }, []);
  function edit(text: string) {
    setMessage(text);
    try {
      window.localStorage.setItem(MESSAGE_KEY, text);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    portalFetch<ReferralData>('/referrals/me').then(setData);
  }, [portalFetch]);

  if (!data) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading invitations" />
      </Container>
    );
  }

  const achievedMilestones = new Set(data.milestones.map((m) => m.milestone));
  const shareUrl = `${church.siteUrl}/im-new?ref=${data.referralCode}`;
  // The member's message, then the church address and their I'm New link (always added).
  const fullText = `${message.trim() || DEFAULT_MESSAGE}\n\nWhere: ${church.address}\nTell us you're coming: ${shareUrl}`;
  const subject = `Come to church with me at ${church.name}`;

  async function share() {
    if (navigator.share) {
      await navigator.share({ title: subject, text: fullText }).catch(() => {});
    } else {
      await copy();
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // clipboard blocked: the text is on screen to copy by hand
    }
  }
  const linkBtn = 'inline-flex h-9 items-center gap-1.5 rounded-full border border-midnight/20 bg-white px-4 text-[15px] text-midnight hover:border-midnight/40';

  return (
    <Container className="flex flex-col gap-8 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Invite someone to church</h1>
      <p className="-mt-6 text-[15px] text-ink-soft">Write a few words in your own voice and send your invitation to friends, family and neighbours. When they fill in the I&apos;m New form, it shows here and the church leaders are told so someone can welcome them.</p>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Your invitation</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          <Textarea label="Your message" value={message} onChange={(e) => edit(e.target.value)} rows={4} maxLength={600} />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button" className="text-navy underline" onClick={() => edit(DEFAULT_MESSAGE)}>Use the suggested message</button>
            <span className="text-ink-soft">The church address and your I&apos;m New link are added for you.</span>
          </div>
          <div className="rounded-lg border border-ink/10 bg-ivory/60 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">What they&apos;ll get</p>
            <p className="whitespace-pre-line text-[15px] text-ink">{message.trim() || DEFAULT_MESSAGE}</p>
            <p className="mt-3 flex items-start gap-1.5 text-[15px] text-ink"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden="true" />{church.address}</p>
            <p className="mt-1 break-all text-[15px] text-navy underline">{shareUrl}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button intent="primary" onClick={share}><Share2 className="h-4 w-4" /> Share</Button>
            <a className={linkBtn} href={`https://wa.me/?text=${encodeURIComponent(fullText)}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp</a>
            <a className={linkBtn} href={`sms:?&body=${encodeURIComponent(fullText)}`}><MessageSquare className="h-4 w-4" aria-hidden="true" /> Text</a>
            <a className={linkBtn} href={`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullText)}`}><Mail className="h-4 w-4" aria-hidden="true" /> Email</a>
            <button type="button" className={linkBtn} onClick={copy}><Copy className="h-4 w-4" aria-hidden="true" /> {copied ? 'Copied' : 'Copy'}</button>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-3xl font-semibold text-ink">{data.totalReferred}</p>
            <p className="text-sm text-ink-soft">people joined through your invitation</p>
          </div>
        </CardBody>
      </Card>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Milestones</h2>
        <div className="flex flex-col gap-2">
          {[1, 3, 5, 10].map((milestone) => {
            const achieved = achievedMilestones.has(milestone);
            return (
              <Card key={milestone} className={cn(!achieved && 'opacity-50')}>
                <CardBody className="flex items-center gap-3">
                  <Star className={achieved ? 'h-5 w-5 text-gold-600' : 'h-5 w-5 text-ink-faint'} />
                  <div>
                    <p className="font-medium text-ink">
                      {milestone} join{milestone > 1 ? 's' : ''}
                    </p>
                    <p className="text-sm text-ink-soft">{MILESTONE_LABELS[milestone]}</p>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </section>
    </Container>
  );
}
