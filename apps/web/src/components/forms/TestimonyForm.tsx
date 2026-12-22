'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Mic, PenLine, Sparkles, Video } from 'lucide-react';
import { Button, Input, Textarea, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch, ApiError } from '@/services/api-client';
import { VideoRecorder } from './VideoRecorder';
import { church } from '@churchos/church-config';

type Kind = 'LIVE' | 'WRITTEN' | 'VIDEO';
type Send = <T>(path: string, init?: RequestInit) => Promise<T>;
interface LiveSundays {
  videoUploads: boolean;
  sundays: { date: string; taken: number; full: boolean }[];
}
interface Upload {
  uploadUrl: string;
  blobName: string;
  mimeType: string;
}

const CHOICES: { kind: Kind; title: string; text: string; Icon: typeof Mic }[] = [
  { kind: 'LIVE', title: 'Share live in church', text: 'Tell the church yourself on a Sunday you choose.', Icon: Mic },
  { kind: 'WRITTEN', title: 'Write it', text: 'Type what God has done.', Icon: PenLine },
  { kind: 'VIDEO', title: 'Record a video', text: 'Use your phone or laptop camera.', Icon: Video },
];

const sunday = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const dmy = (d: string) => d.split('-').reverse().join('/');

/** Upload straight to the church's private storage, with progress. */
function put(url: string, blob: Blob, type: string, onProgress: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('x-ms-blob-type', 'BlockBlob');
    xhr.setRequestHeader('Content-Type', type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Upload failed'));
    xhr.send(blob);
  });
}

/**
 * Three ways to share a testimony. On the public page visitors give their
 * name and a way to reach them; signed-in members (member + send from the
 * portal) are known already.
 */
export function TestimonyForm({ member = false, send, onDone }: { member?: boolean; send?: Send; onDone?: () => void }) {
  const call: Send = send ?? apiFetch;
  const [kind, setKind] = useState<Kind | null>(null);
  const [live, setLive] = useState<LiveSundays | null>(null);
  const [liveSunday, setLiveSunday] = useState<string>('');
  const [video, setVideo] = useState<Blob | null>(null);
  const [anonymous, setAnonymous] = useState(false);
  const [under18, setUnder18] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [done, setDone] = useState<{ kind: Kind; date?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // From the "share your testimony" email for an answered prayer.
  const [prayerToken, setPrayerToken] = useState<string | null>(null);

  useEffect(() => {
    setPrayerToken(new URLSearchParams(window.location.search).get('prayer'));
    apiFetch<LiveSundays>('/testimonies/live-sundays').then(setLive).catch(() => setLive({ videoUploads: false, sundays: [] }));
  }, []);

  const isLive = kind === 'LIVE';
  const canBeAnonymous = kind === 'WRITTEN' || kind === 'VIDEO';
  const needsContact = !member && !(canBeAnonymous && anonymous);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!kind) return;
    setError(null);
    const f = new FormData(event.currentTarget);
    const text = (k: string) => ((f.get(k) as string | null) ?? '').trim();
    if (isLive && !liveSunday) return setError('Please choose a Sunday.');
    if (kind === 'VIDEO' && !video) return setError('Please record or choose your video first.');
    if (kind === 'WRITTEN' && text('content').length < 20) return setError('Please write a few sentences about what God has done.');
    if (needsContact && !text('name')) return setError('Please tell us your name.');
    if (needsContact && !text('phone') && !text('email')) return setError(isLive ? 'Please add your phone number so the pastor can confirm with you.' : 'Please add a phone number or email so we can reach you.');
    if (under18 && kind !== 'WRITTEN' && f.get('guardianConsent') !== 'on') return setError('Please confirm your parent or guardian has agreed.');

    setBusy(true);
    try {
      let videoBlobName: string | undefined;
      if (kind === 'VIDEO' && video) {
        const type = video.type || 'video/mp4';
        const up = await call<Upload>('/testimonies/video-upload', { method: 'POST', body: JSON.stringify({ mimeType: type }) });
        setProgress(0);
        await put(up.uploadUrl, video, up.mimeType, setProgress);
        videoBlobName = up.blobName;
      }
      await call('/testimonies', {
        method: 'POST',
        body: JSON.stringify({
          type: kind,
          content: text('content') || undefined,
          liveSunday: isLive ? liveSunday : undefined,
          videoBlobName,
          isAnonymous: canBeAnonymous && anonymous,
          name: text('name') || undefined,
          email: text('email') || undefined,
          phone: text('phone') || undefined,
          isUnder18: under18,
          guardianConsent: f.get('guardianConsent') === 'on',
          // The portal link carries the prayer request's id; the emailed link its token.
          ...(member ? { sourcePrayerRequestId: prayerToken ?? undefined } : { prayerToken: prayerToken ?? undefined }),
        }),
      });
      setDone({ kind, date: isLive ? liveSunday : undefined });
      onDone?.();
    } catch (err) {
      setError(err instanceof ApiError && err.detail ? err.detail : kind === 'VIDEO' ? 'Your video did not upload. Please check your connection and try again.' : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  if (done) {
    return (
      <EmptyState
        icon={<Sparkles className="h-8 w-8 text-gold-700" />}
        title="Thank you for sharing"
        description={
          done.kind === 'LIVE'
            ? `We've let the pastors know you'd like to share on Sunday ${dmy(done.date!)}. We'll confirm with you before then.`
            : 'Your testimony is with the pastors. Nothing is shared until they have read or watched it.'
        }
      />
    );
  }

  const videoOff = live && !live.videoUploads;

  return (
    <Card>
      <CardBody>
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <fieldset>
            <legend className="mb-3 text-[17px] font-semibold text-ink">How would you like to share?</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {CHOICES.map(({ kind: k, title, text, Icon }) => {
                const off = k === 'VIDEO' && !!videoOff;
                return (
                  <button
                    key={k}
                    type="button"
                    disabled={off}
                    aria-pressed={kind === k}
                    onClick={() => {
                      setKind(k);
                      setError(null);
                    }}
                    className={`flex flex-col items-start gap-1 rounded-2xl border p-4 text-left transition ${
                      kind === k ? 'border-brass bg-brass/10 ring-2 ring-brass/40' : 'border-ivory-line bg-white hover:border-brass/60'
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    <Icon className="h-6 w-6 text-brass-dark" aria-hidden />
                    <span className="font-semibold text-midnight">{title}</span>
                    <span className="text-[14px] text-ink-soft">{off ? 'Coming soon' : text}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {kind === 'LIVE' && (
            <>
              <fieldset>
                <legend className="mb-2 text-[15px] font-semibold text-ink">Which Sunday?</legend>
                {!live ? (
                  <p className="text-[15px] text-ink-soft">Loading Sundays…</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {live.sundays.map((s) => (
                      <button
                        key={s.date}
                        type="button"
                        disabled={s.full}
                        aria-pressed={liveSunday === s.date}
                        onClick={() => setLiveSunday(s.date)}
                        className={`rounded-full border px-4 py-2 text-[15px] ${
                          liveSunday === s.date ? 'border-midnight bg-midnight text-white' : 'border-ivory-line bg-white text-ink hover:border-midnight'
                        } disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        {sunday(s.date)}
                        {s.full && ' · full'}
                      </button>
                    ))}
                  </div>
                )}
              </fieldset>
              <Textarea name="content" label="What is it about? (optional, a line or two for the pastors)" rows={3} maxLength={1000} />
            </>
          )}

          {kind === 'WRITTEN' && <Textarea name="content" label="Your testimony" rows={7} maxLength={6000} />}

          {kind === 'VIDEO' && (
            <>
              <div>
                <p className="mb-2 text-[15px] font-semibold text-ink">Your video (up to 3 minutes)</p>
                <VideoRecorder onChange={setVideo} />
              </div>
              <Textarea name="content" label="A line about it (optional)" rows={2} maxLength={1000} />
            </>
          )}

          {kind && (
            <>
              {needsContact && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Input name="name" label="Your name" autoComplete="name" />
                  <Input name="phone" type="tel" label={isLive ? 'Phone' : 'Phone (or email)'} autoComplete="tel" />
                  <Input name="email" type="email" label="Email (optional)" autoComplete="email" />
                </div>
              )}

              {canBeAnonymous && (
                <label className="flex items-center gap-3 text-[15px] text-ink">
                  <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="h-5 w-5 rounded border-ink/30" />
                  Share anonymously as &ldquo;A member of {church.name}&rdquo;
                </label>
              )}

              {kind !== 'WRITTEN' && (
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-3 text-[15px] text-ink">
                    <input type="checkbox" checked={under18} onChange={(e) => setUnder18(e.target.checked)} className="h-5 w-5 rounded border-ink/30" />
                    I am under 18
                  </label>
                  {under18 && (
                    <label className="ml-8 flex items-center gap-3 text-[15px] text-ink">
                      <input type="checkbox" name="guardianConsent" className="h-5 w-5 rounded border-ink/30" />
                      My parent or guardian has agreed to this
                    </label>
                  )}
                </div>
              )}

              {error && <p className="text-[15px] text-red-700" role="alert">{error}</p>}
              {progress !== null && (
                <div className="flex flex-col gap-1" aria-live="polite">
                  <div className="h-2 rounded bg-ink/10">
                    <div className="h-2 rounded bg-brass transition-all" style={{ width: `${progress}%` }} />
                  </div>
                  <p className="text-[14px] text-ink-soft">Uploading your video… {progress}%</p>
                </div>
              )}

              <Button type="submit" size="lg" disabled={busy}>
                {busy ? 'Sending…' : isLive ? 'Ask to share in church' : kind === 'VIDEO' ? 'Send my video' : 'Send my testimony'}
              </Button>
              <p className="text-[13px] text-ink-soft">The pastors read or watch every testimony first. Nothing is shared without their approval.</p>
            </>
          )}
        </form>
      </CardBody>
    </Card>
  );
}
