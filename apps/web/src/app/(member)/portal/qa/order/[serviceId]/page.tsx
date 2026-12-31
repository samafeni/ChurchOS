import { QaOrder } from '@/components/qa/QaOrder';

export const metadata = { title: 'Order of service — RCCG Carlisle Prayer Chapel' };

export default function Page({ params }: { params: { serviceId: string } }) {
  return <QaOrder serviceId={params.serviceId} />;
}
