import { QaScorecards } from '@/components/qa/QaScorecards';

export const metadata = { title: 'Excellence scorecards — RCCG Carlisle Prayer Chapel' };

export default function Page({ searchParams }: { searchParams: { month?: string } }) {
  return <QaScorecards month={searchParams.month} />;
}
