import { QaCheckForm } from '@/components/qa/QaCheckForm';

export const metadata = { title: 'Checklist — RCCG Carlisle Prayer Chapel' };

export default function Page({ params, searchParams }: { params: { serviceId: string; checklistId: string }; searchParams: { round?: string } }) {
  return <QaCheckForm serviceId={params.serviceId} checklistId={params.checklistId} round={Number(searchParams.round) || 0} />;
}
