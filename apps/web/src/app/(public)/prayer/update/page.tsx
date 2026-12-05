'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HandHeart } from 'lucide-react';
import { Container, Card, CardBody, Spinner } from '@/components/ui';
import { PrayerUpdate } from '@/components/portal/PrayerUpdate';
import { apiFetch } from '@/services/api-client';

interface Info {
  category: string;
  request: string;
  status: 'RECEIVED' | 'PRAYING' | 'ANSWERED' | 'CLOSED';
  firstName: string | null;
}

// Reached from the monthly "how is your prayer request going?" email by
// people who asked for prayer without an account.
export default function PrayerUpdatePage() {
  const [token, setToken] = useState('');
  const [info, setInfo] = useState<Info | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token') ?? '';
    setToken(t);
    apiFetch<Info>(`/prayer/updates/${encodeURIComponent(t)}`)
      .then(setInfo)
      .catch(() => setFailed(true));
  }, []);

  async function send(state: 'STILL_PRAYING' | 'NEWS' | 'ANSWERED', note?: string) {
    await apiFetch(`/prayer/updates/${encodeURIComponent(token)}`, { method: 'POST', body: JSON.stringify({ state, note }) });
    setInfo((cur) => (cur ? { ...cur, status: state === 'ANSWERED' ? 'ANSWERED' : 'PRAYING' } : cur));
  }

  return (
    <Container className="flex max-w-2xl flex-col gap-6 py-16">
      <h1 className="flex items-center gap-3 font-display text-[34px] font-semibold uppercase leading-tight text-midnight">
        <HandHeart className="h-8 w-8 text-brass" aria-hidden /> Your prayer request
      </h1>
      {failed ? (
        <p className="text-[17px] text-[#3E4456]">
          This link is not valid any more. You can always <Link href="/prayer-request" className="font-semibold underline">send a new prayer request</Link>.
        </p>
      ) : !info ? (
        <Spinner label="Loading" />
      ) : (
        <Card>
          <CardBody className="flex flex-col gap-4">
            <p className="text-[15px] uppercase tracking-[0.08em] text-ink-soft">{info.category}</p>
            <p className="text-[18px] text-ink">{info.request}</p>
            {info.status === 'ANSWERED' ? (
              <div className="flex flex-col gap-3 rounded-xl bg-forest/10 p-4 text-forest">
                <p className="text-[17px] font-semibold">Praise God! We are rejoicing with you.</p>
                <p className="text-[16px]">Would you share your testimony to encourage others? You can do it anonymously.</p>
                <Link href={`/testimony?prayer=${encodeURIComponent(token)}`} className="btn-glow self-start bg-midnight px-6 py-3 text-[16px] text-ivory">
                  Share your testimony
                </Link>
              </div>
            ) : info.status === 'CLOSED' ? (
              <p className="text-[16px] text-ink-soft">This request has been closed. You are welcome to send a new one any time.</p>
            ) : (
              <PrayerUpdate onSend={send} />
            )}
          </CardBody>
        </Card>
      )}
    </Container>
  );
}
