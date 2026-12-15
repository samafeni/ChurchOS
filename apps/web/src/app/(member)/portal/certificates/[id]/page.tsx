'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Download } from 'lucide-react';
import { Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { church } from '@churchos/church-config';

interface CertDetail {
  id: string;
  type: string;
  title: string;
  approvedAt: string | null;
  createdAt: string;
  person: { firstName: string; lastName: string; memberNumber: string | null };
}

const HEADINGS: Record<string, { heading: string; line: string }> = {
  BAPTISM: { heading: 'Certificate of Baptism', line: 'was baptised by immersion in the name of the Father, the Son and the Holy Spirit' },
  MEMBERSHIP_WELCOME: { heading: 'Certificate of Membership', line: 'is welcomed as a member of our church family' },
};

const ukDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });

// A designed A4 certificate. "Download PDF" uses the browser's own Save as
// PDF, so no extra software is needed; the page prints on one A4 sheet.
export default function CertificatePage({ params }: { params: { id: string } }) {
  const { portalFetch } = usePortalApi();
  const [cert, setCert] = useState<CertDetail | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    portalFetch<CertDetail>(`/certificates/me/${params.id}`).then(setCert).catch(() => setMissing(true));
  }, [portalFetch, params.id]);

  if (missing) {
    return <p className="py-24 text-center text-ink-soft">This certificate isn&apos;t available.</p>;
  }
  if (!cert) {
    return (
      <div className="flex justify-center py-24">
        <Spinner label="Loading certificate" />
      </div>
    );
  }

  const wording = HEADINGS[cert.type] ?? { heading: 'Certificate of Completion', line: `has successfully completed the ${cert.title} course` };
  const awarded = ukDate(cert.approvedAt ?? cert.createdAt);

  return (
    <div className="px-4 py-8 print:p-0">
      <style>{`@page { size: A4 landscape; margin: 0; } @media print { body { background: #fff; } }`}</style>

      <div className="mx-auto mb-6 flex max-w-[1000px] items-center justify-between print:hidden">
        <Link href="/portal/certificates" className="flex items-center gap-2 text-[15px] font-medium text-ink-soft hover:text-navy">
          <ArrowLeft className="h-4 w-4" aria-hidden /> My certificates
        </Link>
        <Button onClick={() => window.print()} className="flex items-center gap-2">
          <Download className="h-4 w-4" aria-hidden /> Download PDF
        </Button>
      </div>

      <article className="mx-auto aspect-[297/210] w-full max-w-[1000px] bg-[#FAF6EC] p-[2.2%] shadow-xl print:h-[210mm] print:w-[297mm] print:max-w-none print:shadow-none">
        <div className="flex h-full flex-col items-center justify-between border-[3px] border-brass p-[1.2%]">
          <div className="flex h-full w-full flex-col items-center justify-between border border-brass-light px-[7%] py-[3.5%] text-center">
            <header className="flex flex-col items-center gap-2">
              <Image src="/images/rccg-logo.png" alt="" width={84} height={84} className="h-[clamp(44px,6.5vw,72px)] w-auto" />
              <p className="font-brand text-[clamp(11px,1.5vw,16px)] uppercase tracking-[0.3em] text-midnight">The Redeemed Christian Church of God</p>
              <p className="font-brand text-[clamp(10px,1.2vw,13px)] uppercase tracking-[0.35em] text-brass-dark">{church.certificateName}</p>
            </header>

            <div className="flex w-full flex-col items-center gap-[1.1vw] print:gap-4">
              <h1 className="font-display text-[clamp(22px,3.6vw,42px)] font-semibold uppercase tracking-[0.06em] text-midnight">{wording.heading}</h1>
              <p className="text-[clamp(12px,1.5vw,17px)] text-ink-soft">This is to certify that</p>
              <p className="font-accent text-[clamp(26px,4.4vw,52px)] italic leading-tight text-forest">
                {cert.person.firstName} {cert.person.lastName}
              </p>
              <div className="h-px w-1/2 bg-brass" />
              <p className="max-w-[80%] text-[clamp(12px,1.6vw,18px)] text-midnight">{wording.line}</p>
              <p className="text-[clamp(11px,1.3vw,15px)] text-ink-soft">Awarded on {awarded}</p>
            </div>

            <footer className={church.pastors.signatories.length > 1 ? 'grid w-full grid-cols-2 gap-[10%]' : 'grid w-[45%] grid-cols-1'}>
              {church.pastors.signatories.map((name) => (
                <div key={name} className="flex flex-col items-center">
                  <span className="font-accent text-[clamp(16px,2.2vw,26px)] italic text-midnight">{name}</span>
                  <span className="mt-1 h-px w-full bg-midnight/40" />
                  <span className="mt-1 text-[clamp(10px,1.1vw,13px)] uppercase tracking-[0.15em] text-ink-soft">Pastor</span>
                </div>
              ))}
            </footer>
            <p className="text-[clamp(8px,0.9vw,11px)] tracking-[0.1em] text-ink-soft/80">
              Certificate no. {cert.id.slice(0, 8).toUpperCase()}
              {cert.person.memberNumber ? ` · Member no. ${cert.person.memberNumber}` : ''}
            </p>
          </div>
        </div>
      </article>
    </div>
  );
}
