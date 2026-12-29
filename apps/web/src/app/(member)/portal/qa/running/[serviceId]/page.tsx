import { QaRunningOrder } from '@/components/qa/QaRunningOrder';

export const metadata = { title: 'Running order — RCCG Carlisle Prayer Chapel' };

export default function Page({ params }: { params: { serviceId: string } }) {
  return <QaRunningOrder serviceId={params.serviceId} />;
}
