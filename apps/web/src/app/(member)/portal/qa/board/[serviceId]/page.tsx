import { QaBoard } from '@/components/qa/QaBoard';

export const metadata = { title: 'Live board — RCCG Carlisle Prayer Chapel' };

export default function Page({ params }: { params: { serviceId: string } }) {
  return <QaBoard serviceId={params.serviceId} />;
}
