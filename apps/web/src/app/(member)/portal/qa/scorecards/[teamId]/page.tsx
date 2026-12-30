import { church } from '@churchos/church-config';
import { QaScorecard } from '@/components/qa/QaScorecard';

export const metadata = { title: `Department scorecard — ${church.name}` };

export default function Page({ params, searchParams }: { params: { teamId: string }; searchParams: { month?: string } }) {
  return <QaScorecard teamId={params.teamId} month={searchParams.month || new Date().toISOString().slice(0, 7)} />;
}
