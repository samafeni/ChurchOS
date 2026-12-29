import { QaScorecard } from '@/components/qa/QaScorecard';

export const metadata = { title: 'Department scorecard — RCCG Carlisle Prayer Chapel' };

export default function Page({ params, searchParams }: { params: { teamId: string }; searchParams: { month?: string } }) {
  return <QaScorecard teamId={params.teamId} month={searchParams.month || new Date().toISOString().slice(0, 7)} />;
}
