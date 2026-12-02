import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHero, Accent, SectionTitle } from '@/components/layout/PageHero';

export const metadata = { title: 'Training — RCCG Carlisle Prayer Chapel' };

// Public marketing page only — course content and progress never appear
// here (spec §7.1: "never on portal until signed up + assigned").
const TRACKS = [
  ['Workers in Training', 'Want to volunteer on a ministry team? Foundation Class comes first.'],
  ['Ministers in Training', 'By invitation only. Speak to the pastor if you feel this is your calling.'],
];
const SCHOOLS = [
  ['School of Prayer', 'Deepen your prayer life and grow in spiritual discipline.'],
  ['Rapha Nations Healing', 'Understanding divine healing and walking in it.'],
];

export default function TrainingPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="TRAINING"
        title={<>Grow in faith, <Accent>step by step.</Accent></>}
        lede="Wherever you are in your walk with God, there's a next step here for you."
      />

      <section className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
        <div className="relative isolate overflow-hidden rounded-2xl bg-midnight px-7 py-12 text-ivory md:px-14 md:py-16">
          <div aria-hidden className="absolute -right-20 -top-20 -z-10 h-72 w-72 rounded-full border border-brass/30" />
          <p className="text-xs font-semibold tracking-[0.28em] text-brass-light">START HERE</p>
          <p className="mt-4 font-display text-[34px] font-semibold md:text-[46px] uppercase tracking-[0.01em]">Foundation Class</p>
          <p className="mt-4 max-w-xl text-ivory/75">The starting point for every new member: the essentials of faith, and how we do life together as a church family.</p>
          <Link href="/im-new" className="mt-8 btn-glow bg-brass px-7 py-4 text-[15px] font-semibold text-midnight hover:bg-brass-light">
            Start Foundation Class <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {TRACKS.map(([t, b]) => (
            <div key={t} className="rounded-2xl border border-ivory-line bg-white p-8">
              <p className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">{t}</p>
              <p className="mt-3 text-[#3E4456]">{b}</p>
            </div>
          ))}
        </div>

        <SectionTitle eyebrow="SPECIALIST SCHOOLS" title={<>Open to everyone, <span className="font-accent italic font-normal normal-case tracking-normal text-brass-dark">no prerequisites.</span></>} className="mb-8 mt-20" />
        <div className="grid gap-5 md:grid-cols-2">
          {SCHOOLS.map(([t, b]) => (
            <div key={t} className="rounded-2xl border border-ivory-line bg-white p-8">
              <p className="font-display text-2xl font-semibold text-midnight uppercase tracking-[0.01em]">{t}</p>
              <p className="mt-3 text-[#3E4456]">{b}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-5 rounded-2xl border border-ivory-line bg-white p-8 sm:flex-row sm:items-center">
          <p className="text-midnight">Already a member? Sign in to see your courses and progress.</p>
          <div className="flex gap-3">
            <Link href="/login" className="btn-square bg-midnight px-6 py-3 text-sm font-semibold text-ivory">Sign in</Link>
            <Link href="/im-new" className="btn-square border border-midnight/20 px-6 py-3 text-sm font-semibold text-midnight">New here? Join first</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
