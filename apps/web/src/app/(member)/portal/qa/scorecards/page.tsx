import { church } from '@churchos/church-config';
import { QaScorecards } from '@/components/qa/QaScorecards';

export const metadata = { title: `Excellence scorecards — ${church.name}` };

export default function Page({ searchParams }: { searchParams: { month?: string } }) {
  return <QaScorecards month={searchParams.month} />;
}
