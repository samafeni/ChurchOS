'use client';

import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { BrandIcon } from '@/components/layout/SocialIcons';
import { churchProfile } from '@/lib/church-profile';
import { church } from '@churchos/church-config';

// "What blessed you?" under each sermon. Members share what the message
// meant to them on social media (church decision, 03/12/2026), which also
// spreads the sermon. Nothing is stored on this site.
export function SermonImpact({ sermonId, title }: { sermonId: string; title: string }) {
  const [words, setWords] = useState('');
  const [copied, setCopied] = useState(false);

  const site = typeof window !== 'undefined' ? window.location.origin : '';
  const link = `${site}/watch/${sermonId}`;
  const text = `${words.trim() ? `${words.trim()}\n\n` : ''}"${title}", ${church.name} ${churchProfile.socialHandle}`;
  const enc = encodeURIComponent;

  const copy = async () => {
    await navigator.clipboard.writeText(`${text}\n${link}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: link });
        return;
      } catch {
        /* cancelled: fall through to copy */
      }
    }
    await copy();
  };

  const youtube = churchProfile.socials.find((s) => s.label === 'YouTube')?.href;
  const btn = 'inline-flex items-center gap-2 rounded-full border border-ivory-line bg-white px-4 py-2.5 text-[15px] font-medium text-midnight transition hover:border-brass';

  return (
    <section className="mt-8 rounded-2xl border border-ivory-line bg-white p-6 md:p-8">
      <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">YOUR RESPONSE</p>
      <h2 className="mt-2 font-display text-[26px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight">What blessed you?</h2>
      <p className="mt-2 text-[16px] text-[#3E4456]">Share how this message spoke to you. Your words could be what someone else needs to hear today.</p>

      <label className="mt-5 block">
        <span className="sr-only">What blessed you</span>
        <textarea
          value={words}
          onChange={(e) => setWords(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="This message reminded me that…"
          className="w-full rounded-xl border border-ivory-line bg-ivory/50 px-4 py-3 text-[16px] text-ink focus:border-brass focus:outline-none"
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={share} className={`${btn} !border-midnight !bg-midnight !text-ivory`}>
          <Share2 className="h-4 w-4" aria-hidden /> Share
        </button>
        <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${enc(`${text}\n${link}`)}`}>
          <BrandIcon brand="whatsapp" /> WhatsApp
        </a>
        <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${enc(link)}&quote=${enc(text)}`}>
          <BrandIcon brand="facebook" /> Facebook
        </a>
        <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://x.com/intent/post?text=${enc(text)}&url=${enc(link)}`}>
          <span className="text-[15px] font-bold leading-none">𝕏</span> X
        </a>
        <button type="button" onClick={copy} className={btn}>
          {copied ? <Check className="h-4 w-4 text-green-700" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy for Instagram / TikTok'}
        </button>
      </div>

      {youtube && (
        <p className="mt-5 text-[15px] text-[#3E4456]">
          Or leave a comment on our{' '}
          <a href={youtube} target="_blank" rel="noopener noreferrer" className="border-b border-brass font-semibold text-midnight">
            YouTube channel
          </a>{' '}
          and tag us {churchProfile.socialHandle}.
        </p>
      )}
    </section>
  );
}
