import { church } from '@churchos/church-config';
import { QaChecklists } from '@/components/qa/QaChecklists';

export const metadata = { title: `Checklists — ${church.name}` };

export default function Page() {
  return <QaChecklists />;
}
