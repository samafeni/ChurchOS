import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Calendar, Clock, HeartHandshake, MapPin } from 'lucide-react';
import { Container } from '@/components/ui';
import { Countdown } from '@/components/events/Countdown';
import { serverFetch } from '@/lib/server-api';
import { churchProfile } from '@/lib/church-profile';
import { church } from '@churchos/church-config';

// The Sunday service start ("9:45am"), from church-config qa.sunday.
const [H, M] = church.qa.sunday.time.split(':').map(Number);
const START = `${((H + 11) % 12) + 1}${M ? `:${String(M).padStart(2, '0')}` : ''}${H < 12 ? 'am' : 'pm'}`;

interface Invite { family: string; sunday: string; label: string; reason: string; startsAt: string }
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export async function generateMetadata({ params }: { params: { code: string } }) {
  const inv = await serverFetch<Invite | null>(`/thanksgiving/invite/${encodeURIComponent(params.code)}`, null);
  if (!inv) return { title: `Family thanksgiving — ${churchProfile.name}` };
  const title = `You're invited: ${cap(inv.family)} thanksgiving`;
  const description = `${inv.reason} on ${inv.label}, ${START} at ${churchProfile.name}. Come and celebrate with us!`;
  return {
    title: `${title} — ${churchProfile.name}`,
    description,
    openGraph: { title, description, images: [church.id === 'limelight' ? { url: `${church.siteUrl}/images/limelight/congregation.jpg`, width: 1440, height: 810 } : { url: `${church.siteUrl}/images/congregation-joy.jpg`, width: 1200, height: 630 }] },
    robots: { index: false },
  };
}

// The page a family's friends open from their WhatsApp invitation.
export default async function ThanksgivingInvitePage({ params, searchParams }: { params: { code: string }; searchParams: { ref?: string } }) {
  const inv = await serverFetch<Invite | null>(`/thanksgiving/invite/${encodeURIComponent(params.code)}`, null);
  if (!inv) notFound();
  const ref = searchParams.ref ? `&ref=${encodeURIComponent(searchParams.ref)}` : '';
  const start = inv.startsAt.replace(/[-:]|\.\d{3}/g, '');
  const end = new Date(new Date(inv.startsAt).getTime() + church.qa.sunday.minutes * 60_000).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const calendar = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`${cap(inv.family)} thanksgiving`)}&dates=${start}/${end}&location=${encodeURIComponent(churchProfile.address)}&details=${encodeURIComponent(`${inv.reason} at ${churchProfile.name}. Service starts at ${START}.`)}`;

  return (
    <Container className="py-12 md:py-20">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <div className="text-center">
          <HeartHandshake className="mx-auto h-12 w-12 text-brass" aria-hidden />
          <p className="mt-4 font-display text-[15px] font-semibold uppercase tracking-[0.18em] text-brass">You&apos;re invited</p>
          <h1 className="mt-2 font-display text-[40px] font-semibold uppercase leading-[1.05] text-midnight md:text-[54px]">{cap(inv.family)} thanksgiving</h1>
          <p className="mt-3 text-[17px] text-ink-soft">
            Come and celebrate with them as they give thanks to God: <strong className="text-ink">{inv.reason}</strong>.
          </p>
        </div>

        <div className="rounded-[24px] border border-ivory-line bg-white px-4 py-7">
          <Countdown startsAt={inv.startsAt} variant="rings" />
        </div>

        <div className="flex flex-col gap-3 rounded-[24px] border border-ivory-line bg-white p-6 text-[16px] text-ink">
          <p className="flex items-center gap-3"><Calendar className="h-5 w-5 shrink-0 text-brass" aria-hidden /> {inv.label}</p>
          <p className="flex items-center gap-3"><Clock className="h-5 w-5 shrink-0 text-brass" aria-hidden /> Service starts at {START}</p>
          <p className="flex items-start gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brass" aria-hidden /> <span>{churchProfile.name}<br /><span className="text-ink-soft">{churchProfile.address}</span></span></p>
          <div className="mt-2 flex flex-wrap gap-3">
            <a href={churchProfile.directionsUrl} target="_blank" rel="noopener noreferrer" className="rounded-full border border-navy/30 px-4 py-2 text-[15px] font-semibold text-navy hover:bg-navy-50">Directions</a>
            <a href={calendar} target="_blank" rel="noopener noreferrer" className="rounded-full border border-navy/30 px-4 py-2 text-[15px] font-semibold text-navy hover:bg-navy-50">Add to calendar</a>
          </div>
        </div>

        <div className="rounded-[24px] bg-midnight p-6 text-center text-white">
          <p className="font-display text-2xl font-semibold uppercase">First time with us?</p>
          <p className="mt-1 text-[15px] text-white/80">Let us know you&apos;re coming and we&apos;ll look out for you. Everyone is welcome.</p>
          <Link href={`/im-new${ref ? `?${ref.slice(1)}` : ""}`} className="mt-4 inline-block rounded-full bg-brass px-6 py-3 font-semibold text-midnight hover:bg-brass/90">I&apos;m coming</Link>
        </div>
      </div>
    </Container>
  );
}
