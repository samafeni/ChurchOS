import Link from 'next/link';
import { PageHero, Accent } from '@/components/layout/PageHero';

export const metadata = { title: 'What We Believe — RCCG Carlisle Prayer Chapel' };

const BELIEFS = [
  {
    title: 'The Bible',
    scripture: '2 Timothy 3:16-17',
    statement: 'We believe the Bible is the inspired, infallible word of God and the final authority for faith and life.',
  },
  {
    title: 'The Trinity',
    scripture: 'Matthew 28:19',
    statement: 'We believe in one God, eternally existing in three persons: Father, Son, and Holy Spirit.',
  },
  {
    title: 'Jesus Christ',
    scripture: 'John 1:1',
    statement: 'We believe Jesus Christ is fully God and fully man, the eternal Word made flesh.',
  },
  {
    title: 'Salvation',
    scripture: 'Ephesians 2:8-9',
    statement: 'We believe salvation is by grace through faith in Jesus Christ, not by works, so no one can boast.',
  },
  {
    title: 'The Holy Spirit',
    scripture: 'Acts 2:4',
    statement: 'We believe in the present ministry and infilling of the Holy Spirit, empowering believers for life and service.',
  },
  {
    title: 'Holiness',
    scripture: '1 Peter 1:15-16',
    statement: 'We believe believers are called to a holy life, reflecting the character of the God who called them.',
  },
  {
    title: 'Prayer',
    scripture: '1 Thessalonians 5:17',
    statement: 'We believe in a life of continual prayer as the foundation of a believer’s walk with God.',
  },
  {
    title: 'The Church',
    scripture: 'Hebrews 10:25',
    statement: 'We believe in the local church as a gathered family of believers, meeting together in worship and fellowship.',
  },
  {
    title: 'Baptism & Communion',
    scripture: 'Matthew 28:19; 1 Corinthians 11:23-26',
    statement: 'We believe in water baptism as an act of obedience and Holy Communion as a remembrance of Christ’s sacrifice.',
  },
  {
    title: 'The Second Coming',
    scripture: 'Acts 1:11',
    statement: 'We believe Jesus Christ will return in the same way He departed, and every believer lives in that hope.',
  },
];

export default function WhatWeBelievePage() {
  return (
    <main className="bg-ivory">
      <PageHero eyebrow="WHAT WE BELIEVE" title={<>Ten convictions <Accent>that shape us.</Accent></>} image={{ src: '/images/sunday-service.jpg', alt: 'Members listening during a Sunday service', position: 'center 35%' }}
        lede="The truths at the heart of our worship, our prayer and our life together." />
      <section className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
        <div className="grid gap-px overflow-hidden rounded-2xl border border-ivory-line bg-ivory-line md:grid-cols-2">
          {BELIEFS.map((belief, index) => (
            <div key={belief.title} className="bg-white p-7 md:p-10">
              <p className="flex items-baseline justify-between gap-4">
                <span className="font-display text-[15px] text-brass-dark">{String(index + 1).padStart(2, '0')}</span>
                <span className="text-[14px] font-semibold tracking-[0.14em] text-forest">{belief.scripture.toUpperCase()}</span>
              </p>
              <p className="mt-4 font-display text-[26px] font-semibold text-midnight uppercase tracking-[0.01em]">{belief.title}</p>
              <p className="mt-3 text-[#3E4456]">{belief.statement}</p>
            </div>
          ))}
        </div>
        <p className="mt-12 text-[19px] text-[#3E4456]">
          Want to talk about any of this?{' '}
          <Link href="/contact" className="border-b border-brass pb-0.5 font-medium text-midnight">Get in touch</Link>
        </p>
      </section>
    </main>
  );
}
