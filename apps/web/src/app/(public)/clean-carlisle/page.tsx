import { notFound } from 'next/navigation';
import { site } from '@/churches';

// Church 1's Clean Carlisle page. Other churches have no page here.
const outreach = site.outreach?.slug === 'clean-carlisle' ? site.outreach : null;

export const metadata = outreach?.metadata ?? {};

export default function OutreachPage() {
  if (!outreach) notFound();
  const Page = outreach.Page;
  return <Page />;
}
