'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import { Avatar, Button } from '@/components/ui';
import { useConfirm } from '@/components/ui/ConfirmDialog';

type Fetch = <T>(path: string, init?: RequestInit) => Promise<T>;

const VIEW = 260; // the crop circle on screen, in px
const OUT = 320; // the saved photo: a small square JPEG, loads fast

// "Upload photo" at the top of My profile: take or choose a photo, move and
// zoom it inside the circle, save. Adults only (the page hides it for
// under-18s, and the server refuses).
export function PhotoUpload({
  firstName,
  lastName,
  photoUrl,
  allowed,
  send,
  onChange,
}: {
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  allowed: boolean;
  send: Fetch;
  onChange: (photoUrl: string | null) => void;
}) {
  const ask = useConfirm();
  const pick = useRef<HTMLInputElement>(null);
  const snap = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const base = img ? VIEW / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const w = img ? img.naturalWidth * base * zoom : 0;
  const h = img ? img.naturalHeight * base * zoom : 0;
  // Keep the photo covering the whole circle.
  const clamp = (x: number, y: number) => ({
    x: Math.min((w - VIEW) / 2, Math.max(-(w - VIEW) / 2, x)),
    y: Math.min((h - VIEW) / 2, Math.max(-(h - VIEW) / 2, y)),
  });
  useEffect(() => {
    setOff((o) => clamp(o.x, o.y));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, img]);

  function open(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError('Please choose a photo.');
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => {
      setImg(el);
      setZoom(1);
      setOff({ x: 0, y: 0 });
    };
    el.onerror = () => setError('That photo could not be opened. Please try a JPEG or PNG.');
    el.src = url;
  }

  async function save() {
    if (!img) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext('2d')!;
      const k = OUT / VIEW;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, OUT, OUT);
      ctx.drawImage(img, ((VIEW - w) / 2 + off.x) * k, ((VIEW - h) / 2 + off.y) * k, w * k, h * k);
      const image = canvas.toDataURL('image/jpeg', 0.85);
      const r = await send<{ photoUrl: string }>('/photos/me', { method: 'PUT', body: JSON.stringify({ image }) });
      URL.revokeObjectURL(img.src);
      setImg(null);
      onChange(r.photoUrl);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Your photo could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await ask({ title: 'Remove your photo?', impact: 'Your initials will show instead. You can upload a new photo at any time.', confirmLabel: 'Remove photo' }))) return;
    await send('/photos/me', { method: 'DELETE' });
    onChange(null);
  }

  if (img) {
    return (
      <div className="flex flex-col items-center gap-3">
        <div
          className="relative touch-none select-none overflow-hidden rounded-md bg-ink/5"
          style={{ width: VIEW, height: VIEW, cursor: 'grab' }}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setOff(clamp(d.ox + e.clientX - d.x, d.oy + e.clientY - d.y));
          }}
          onPointerUp={() => (drag.current = null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={img.src}
            alt="Your new photo"
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{ width: w, height: h, left: (VIEW - w) / 2 + off.x, top: (VIEW - h) / 2 + off.y }}
          />
          <div className="pointer-events-none absolute inset-0 rounded-full" style={{ boxShadow: '0 0 0 200px rgba(255,255,255,0.75)' }} />
        </div>
        <label className="flex w-[260px] items-center gap-2 text-sm text-ink-soft">
          Zoom
          <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1" />
        </label>
        <p className="text-sm text-ink-soft">Drag to move the photo inside the circle.</p>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <Button intent="primary" size="sm" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save photo'}</Button>
          <Button intent="secondary" size="sm" onClick={() => setImg(null)} disabled={busy}>Cancel</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar firstName={firstName} lastName={lastName} photoUrl={photoUrl} size="lg" className="!h-20 !w-20 text-xl" />
      {allowed ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button intent="secondary" size="sm" onClick={() => pick.current?.click()}>
              <ImagePlus className="h-4 w-4" /> {photoUrl ? 'Change photo' : 'Upload photo'}
            </Button>
            <Button intent="secondary" size="sm" className="sm:hidden" onClick={() => snap.current?.click()}>
              <Camera className="h-4 w-4" /> Take a photo
            </Button>
            {photoUrl && (
              <Button intent="secondary" size="sm" onClick={remove}>
                <Trash2 className="h-4 w-4" /> Remove
              </Button>
            )}
          </div>
          <p className="text-sm text-ink-soft">Shown to your fellowship, departments and church admins. Never on the public website.</p>
          {error && <p className="text-sm text-red-700">{error}</p>}
          <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
          <input ref={snap} type="file" accept="image/*" capture="user" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      ) : (
        <p className="text-sm text-ink-soft">Profile photos are for members aged 18 and over.</p>
      )}
    </div>
  );
}
