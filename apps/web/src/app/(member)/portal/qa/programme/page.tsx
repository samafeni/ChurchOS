import { church } from '@churchos/church-config';
import { QaProgramme } from '@/components/qa/QaProgramme';

export const metadata = { title: `Order of service — ${church.name}` };

export default function Page() {
  return <QaProgramme />;
}
