import { church } from '@churchos/church-config';
import { ThanksgivingMine } from '@/components/thanksgiving/ThanksgivingMine';

export const metadata = { title: `Family thanksgiving — ${church.name}` };

export default function Page() {
  return <ThanksgivingMine />;
}
