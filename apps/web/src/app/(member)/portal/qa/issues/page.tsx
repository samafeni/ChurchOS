import { church } from '@churchos/church-config';
import { QaIssues } from '@/components/qa/QaIssues';

export const metadata = { title: `Issues — ${church.name}` };

export default function Page() {
  return <QaIssues />;
}
