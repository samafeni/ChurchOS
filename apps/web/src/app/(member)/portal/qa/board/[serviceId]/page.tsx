import { church } from '@churchos/church-config';
import { QaBoard } from '@/components/qa/QaBoard';

export const metadata = { title: `Live board — ${church.name}` };

export default function Page({ params }: { params: { serviceId: string } }) {
  return <QaBoard serviceId={params.serviceId} />;
}
