import { church } from '@churchos/church-config';
import { QaPoster } from '@/components/qa/QaPoster';

export const metadata = { title: `Check-in poster — ${church.name}` };

export default function Page() {
  return <QaPoster />;
}
