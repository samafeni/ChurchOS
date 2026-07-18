'use client';

import { useState } from 'react';
import { Facebook, Link as LinkIcon, Mail, Check } from 'lucide-react';

// WhatsApp, Facebook, Email, Copy — with a rich thumbnail preview handled by
// each platform's own Open Graph scraping of the page (see the metadata
// export on the event detail page), not something this component builds.
export function ShareLinks({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex items-center gap-3">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${title} — ${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-green-700 hover:text-green-800"
        aria-label="Share on WhatsApp"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.44 9.9-9.9S17.5 2 12.04 2Z" />
        </svg>
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-navy hover:text-navy-700"
        aria-label="Share on Facebook"
      >
        <Facebook className="h-5 w-5" />
      </a>
      <a href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`} className="text-ink-soft hover:text-ink" aria-label="Share by email">
        <Mail className="h-5 w-5" />
      </a>
      <button onClick={copyLink} className="text-ink-soft hover:text-ink" aria-label="Copy link" type="button">
        {copied ? <Check className="h-5 w-5 text-green-700" /> : <LinkIcon className="h-5 w-5" />}
      </button>
    </div>
  );
}
