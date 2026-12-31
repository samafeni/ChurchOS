import { church } from '@churchos/church-config';
import { QaOrder } from '@/components/qa/QaOrder';

export const metadata = { title: `Order of service — ${church.name}` };

export default function Page({ params }: { params: { serviceId: string } }) {
  return <QaOrder serviceId={params.serviceId} />;
}
