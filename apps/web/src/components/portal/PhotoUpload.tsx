'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Plus, Trash2 } from 'lucide-react';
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
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Like an attach menu: tapping outside it, or Escape, closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const away = (e: PointerEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setMenuOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [menuOpen]);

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

  // Camera: phones use their own camera app (capture="user"). On a computer
  // the browser can't do that, so we show the webcam here and take a still.
  const [cam, setCam] = useState<MediaStream | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (cam && video.current) video.current.srcObject = cam;
    return () => cam?.getTracks().forEach((t) => t.stop());
  }, [cam]);

  async function camera() {
    setError(null);
    const phone = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (phone || !navigator.mediaDevices?.getUserMedia) return snap.current?.click();
    try {
      setCam(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }));
    } catch (e) {
      const name = (e as DOMException)?.name;
      setError(
        name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow the camera for this site in your browser (the icon in the address bar), or choose a photo instead.'
          : name === 'NotFoundError'
            ? 'No camera was found on this computer. Please choose a photo instead.'
            : 'The camera could not be opened. Please choose a photo instead.',
      );
    }
  }

  function takeStill() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext('2d')!;
    // Mirror it back, so it matches what they saw.
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    cam?.getTracks().forEach((t) => t.stop());
    setCam(null);
    c.toBlob((b) => b && open(new File([b], 'camera.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.92);
  }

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

  if (cam) {
    return (
      <div className="flex flex-col items-center gap-3">
        <video ref={video} autoPlay playsInline muted className="w-full max-w-md -scale-x-100 rounded-md bg-black" />
        <div className="flex gap-2">
          <Button intent="primary" size="sm" onClick={takeStill}><Camera className="h-4 w-4" /> Take photo</Button>
          <Button intent="secondary" size="sm" onClick={() => { cam.getTracks().forEach((t) => t.stop()); setCam(null); }}>Cancel</Button>
        </div>
      </div>
    );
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
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
      {/* shrink-0: a long note beside it must never squash the photo into an oval */}
      <div className="relative w-fit shrink-0" ref={menuRef}>
        <Avatar
          firstName={firstName}
          lastName={lastName}
          photoUrl={photoUrl}
          size="lg"
          className="!h-28 !w-28 !max-w-none shrink-0 text-3xl shadow-md ring-4 ring-white"
        />
        {allowed && (
          <button
            type="button"
            aria-label={photoUrl ? 'Change or remove your photo' : 'Add a photo'}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="absolute bottom-0.5 right-0.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-midnight text-white shadow-md hover:bg-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
        {menuOpen && (
          <div role="menu" className="absolute left-0 top-full z-20 mt-2 w-56 overflow-hidden rounded-lg border border-ink/10 bg-white py-1 shadow-lg">
            <button role="menuitem" type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-ink hover:bg-ink/5" onClick={() => { setMenuOpen(false); camera(); }}>
              <Camera className="h-5 w-5 text-ink-soft" /> Camera
            </button>
            <button role="menuitem" type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-ink hover:bg-ink/5" onClick={() => { setMenuOpen(false); pick.current?.click(); }}>
              <ImagePlus className="h-5 w-5 text-ink-soft" /> Photos
            </button>
            {photoUrl && (
              <>
                <div className="my-1 border-t border-ink/10" />
                <button role="menuitem" type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-red-700 hover:bg-red-50" onClick={() => { setMenuOpen(false); remove(); }}>
                  <Trash2 className="h-5 w-5" /> Remove photo
                </button>
              </>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1">
        {allowed ? (
          <>
            <p className="font-medium text-ink">{photoUrl ? 'Your photo' : 'Add a photo'}</p>
            <p className="text-sm text-ink-soft">
              Tap + to take a photo or choose one. Seen only by you, your household, people in your fellowships and departments, and church admins. Never on the public website.
            </p>
          </>
        ) : (
          <p className="text-sm text-ink-soft">Profile photos are for members aged 18 and over.</p>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
      <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={snap} type="file" accept="image/*" capture="user" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
