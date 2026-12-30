import { church } from '@churchos/church-config';
import { QaHome } from '@/components/qa/QaHome';

export const metadata = { title: `Service checks — ${church.name}` };

export default function Page() {
  return <QaHome />;
}
