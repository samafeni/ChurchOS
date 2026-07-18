import Link from 'next/link';
import { Container, Card, CardBody } from '@/components/ui';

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
    <Container className="py-12">
      <h1 className="font-display text-3xl font-semibold text-ink">What We Believe</h1>
      <p className="mt-3 max-w-prose text-ink-soft">Ten convictions that shape everything we do.</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {BELIEFS.map((belief, index) => (
          <Card key={belief.title}>
            <CardBody>
              <p className="text-xs font-semibold uppercase tracking-wide text-gold-700">
                {String(index + 1).padStart(2, '0')} · {belief.scripture}
              </p>
              <p className="mt-1 font-display text-lg font-semibold text-ink">{belief.title}</p>
              <p className="mt-2 text-sm text-ink-soft">{belief.statement}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      <p className="mt-10 text-ink-soft">
        Want to talk about any of this?{' '}
        <Link href="/contact" className="font-medium text-navy hover:underline">
          Get in touch
        </Link>
        .
      </p>
    </Container>
  );
}
