import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHero, Accent, SectionTitle } from '@/components/layout/PageHero';
import { BrandIcon } from '@/components/layout/SocialIcons';
import { churchProfile } from '@/lib/church-profile';
import { GlowCard } from '@/components/ui/GlowCard';
import { church } from '@churchos/church-config';
import { site } from '@/churches';

export const metadata = { title: `Training — ${church.name}` };

// The training platform lives in the member portal. Signed-out visitors
// are sent to sign in first and then brought straight back here.
const TRAINING_PLATFORM = '/portal/training';

// Programmes as described on the church's own website. Course content and
// progress live in the member portal, never on this public page (§7.1).
const PROGRAMMES = [
  {
    tag: 'Foundation',
    title: 'New Believers Class',
    who: 'For anyone who has recently given their life to Christ or wants to understand what it means to follow Jesus.',
    body: 'We walk through the foundations of Christian faith: salvation, prayer, Bible reading, church, and identity in Christ. A safe, unhurried space with no assumed background.',
  },
  {
    tag: 'Ministry',
    title: "Workers' Training",
    who: 'For every member who serves in any department of the church.',
    body: 'Covers kingdom culture, servant leadership, protocol, and the heart behind church service. Run periodically and required for those stepping into new roles.',
  },
  {
    tag: 'Leadership',
    title: 'Leadership Development',
    who: 'For emerging leaders and department heads being prepared for greater responsibility.',
    body: 'A structured programme covering vision, people management, accountability, and spiritual authority. Run in seasons, tied to the church calendar.',
  },
  {
    tag: 'Intercession',
    title: 'Prayer School',
    who: 'Developing a strong, consistent prayer life, individually and together.',
    body: 'Sessions on intercession, spiritual warfare, praying the Word, and keeping a personal altar. Open to all members.',
  },
];

export default function TrainingPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="DISCIPLESHIP"
        title={<>Grow deeper. <Accent>Serve with purpose.</Accent></>}
        image={site.heroes.training}
        lede={`Training and discipleship programmes for every stage of your journey at ${church.name}.`}
      />

      <section className="mx-auto grid max-w-7xl gap-8 px-5 py-14 md:px-8 md:py-20 lg:grid-cols-[1fr_1.3fr] lg:gap-16">
        <SectionTitle eyebrow="WHY WE TRAIN" title={<>A church that <span className="font-accent font-normal normal-case italic tracking-normal text-brass-dark">builds people</span></>} />
        <div className="flex flex-col gap-4 text-[19px] leading-relaxed text-[#3E4456]">
          <p>Attending Sunday service is the beginning, not the whole. We believe that every person who walks through our doors carries a gift, a calling, and a capacity that God wants to develop.</p>
          <p>Our training programmes are not academic exercises. They are practical, grounded in Scripture, and designed to produce disciples who know who they are and what they are here to do.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <p className="text-[14px] font-semibold tracking-[0.24em] text-forest">WHAT WE OFFER</p>
          <p className="text-[17px] text-[#3E4456]">
            New to {church.name}?{' '}
            <Link href="/im-new" className="border-b border-brass pb-0.5 font-semibold text-midnight">Join us first</Link>, then sign in to start a course.
          </p>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {PROGRAMMES.map((p, i) => (
            <GlowCard key={p.title} href={TRAINING_PLATFORM} tone={(['gold', 'green', 'navy', 'green'] as const)[i]} bodyClassName="p-7 md:p-9">
              <span className="self-start rounded-md bg-forest px-2.5 py-1 font-display text-[15px] font-semibold uppercase tracking-[0.14em] text-ivory">{p.tag}</span>
              <h3 className="mt-4 font-display text-[28px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight">{p.title}</h3>
              <p className="mt-2 font-semibold text-forest">{p.who}</p>
              <p className="mt-3 leading-relaxed text-[#3E4456]">{p.body}</p>
              <span className="flex-1" />
              <span className="mt-6 flex items-center justify-between border-t border-ivory-line pt-5 font-semibold text-forest">
                Open in the training platform
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ivory transition group-hover:bg-forest group-hover:text-ivory">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </span>
            </GlowCard>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-14 md:px-8 md:pb-20">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-forest p-7 text-ivory md:p-10">
            <p className="text-[14px] font-semibold tracking-[0.24em] text-brass-light">DEEPER STUDY</p>
            <h3 className="mt-3 font-display text-[30px] font-semibold uppercase leading-tight tracking-[0.01em]">RCCG Open Bible College</h3>
            <p className="mt-3 text-ivory/80">As part of the Redeemed Christian Church of God, our members have access to the RCCG Open Bible College, a formal theological education programme for deeper study of Scripture, ministry and Christian leadership.</p>
            <Link href="/contact" className="btn-square mt-6 bg-ivory px-6 py-3.5 text-[17px] text-midnight">
              Ask about Open Bible College <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="rounded-2xl border border-ivory-line bg-white p-7 md:p-10">
            <p className="text-[14px] font-semibold tracking-[0.24em] text-forest">READY TO GROW?</p>
            <h3 className="mt-3 font-display text-[30px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight">Talk to us about next steps</h3>
            <p className="mt-3 text-[#3E4456]">Whether you are brand new to faith or looking to step into leadership, we will point you in the right direction.</p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              {churchProfile.whatsappCommunityLink ? (
                <a href={churchProfile.whatsappCommunityLink} target="_blank" rel="noopener noreferrer" className="btn-glow bg-brass px-6 py-3.5 text-[17px] text-midnight">
                  <BrandIcon brand="whatsapp" className="h-4 w-4" /> Message us on WhatsApp
                </a>
              ) : null}
              <Link href={TRAINING_PLATFORM} className="border-b border-brass pb-0.5 font-semibold text-midnight">
                Go to the training platform
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
