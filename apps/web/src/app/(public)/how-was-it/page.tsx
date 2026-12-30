import { church } from '@churchos/church-config';
import { ServiceFeedback } from '@/components/qa/ServiceFeedback';

export const metadata = { title: `How was today's service? — ${church.name}` };

// Opened from the QR code shown at the end of the service. Anonymous.
export default function HowWasItPage() {
  return (
    <main className="bg-ivory px-4 pb-32 pt-12">
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <ServiceFeedback />
      </div>
    </main>
  );
}
