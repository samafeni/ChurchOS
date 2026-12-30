import { church } from '@churchos/church-config';
import { QaRunningOrder } from '@/components/qa/QaRunningOrder';

export const metadata = { title: `Running order — ${church.name}` };

export default function Page({ params }: { params: { serviceId: string } }) {
  return <QaRunningOrder serviceId={params.serviceId} />;
}
