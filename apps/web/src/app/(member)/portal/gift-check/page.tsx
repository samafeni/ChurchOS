import { GiftCheck } from '@/components/protocol/GiftCheck';
import { church } from '@churchos/church-config';

export const metadata = { title: `Gift check — ${church.name}` };

export default function PortalGiftCheckPage() {
  return <GiftCheck />;
}
