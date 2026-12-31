import { church } from '@churchos/church-config';
import { QaOrderList } from '@/components/qa/QaOrderList';

export const metadata = { title: `Order of service — ${church.name}` };

export default function Page() {
  return <QaOrderList />;
}
