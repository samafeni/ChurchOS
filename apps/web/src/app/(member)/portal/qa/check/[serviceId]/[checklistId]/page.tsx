import { church } from '@churchos/church-config';
import { QaCheckForm } from '@/components/qa/QaCheckForm';

export const metadata = { title: `Checklist — ${church.name}` };

export default function Page({ params, searchParams }: { params: { serviceId: string; checklistId: string }; searchParams: { round?: string } }) {
  return <QaCheckForm serviceId={params.serviceId} checklistId={params.checklistId} round={Number(searchParams.round) || 0} />;
}
