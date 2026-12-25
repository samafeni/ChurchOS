'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth, ApiError } from '@/lib/auth-context';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

// The member's own photo on My profile: take or choose a photo, drag and
// zoom it inside the circle, save. The browser saves exactly what's in the
// circle as a small 320x320 JPEG; the server checks it again. Photos stay
// private (see PhotoAccessInterceptor): only the member, their household,
// people in their fellowships/departments and Super Admins see them. Adults
// only: the page shows a note instead for under-18s, and the server refuses.
const VIEW = 260; // the crop square on screen, in px
const OUT = 320; // the saved photo
const MAX_CHARS = 95_000; // under the API's request limit (80 KB JPEG at most)

export function ProfilePhoto({ firstName, lastName, photoUrl, canUpload, adultsOnly, onChange }: {
  firstName: string;
  lastName: string;
  photoUrl: string | null | undefined;
  canUpload: boolean;
  adultsOnly: boolean;
  onChange: (photoUrl: string | null) => void;
}) {
  const { portalFetch } = usePortalApi();
  const { refreshProfile } = useAuth();
  const toast = useToast();
  const ask = useConfirm();
  const pick = useRef<HTMLInputElement>(null);
  const snap = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  // Webcam on computers (phones use their own camera app via capture="user").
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
      setCam(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }));
    } catch (e) {
      const name = (e as { name?: string })?.name;
      setError(name === 'NotAllowedError'
        ? 'Camera access was blocked. Allow the camera for this site in your browser (the camera icon in the address bar), or choose Photos instead.'
        : 'No camera was found on this computer. Please choose Photos instead.');
    }
  }
  function takeShot() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    // Save it the way the preview shows it (mirrored, like a mirror).
    ctx.translate(c.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(v, 0, 0);
    const el = new Image();
    el.onload = () => { setImg(el); setZoom(1); setOff({ x: 0, y: 0 }); };
    el.src = c.toDataURL('image/jpeg', 0.92);
    setCam(null);
  }
  const menuRef = useRef<HTMLDivElement>(null);
  // Close the + menu on a tap outside it or Escape.
  useEffect(() => {
    if (!menu) return;
    const outside = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, [menu]);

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

  function close() {
    if (img?.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
    setImg(null);
  }

  async function save() {
    if (!img) return;
    setBusy(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      const k = OUT / VIEW;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, OUT, OUT);
      ctx.drawImage(img, ((VIEW - w) / 2 + off.x) * k, ((VIEW - h) / 2 + off.y) * k, w * k, h * k);
      let dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      for (const q of [0.75, 0.6]) if (dataUrl.length > MAX_CHARS) dataUrl = canvas.toDataURL('image/jpeg', q);
      const r = await portalFetch<{ photoUrl: string | null }>('/people/me/photo', { method: 'POST', body: JSON.stringify({ dataUrl }) });
      close();
      onChange(r.photoUrl);
      await refreshProfile();
      toast('Your photo has been saved.');
    } catch (err) {
      setError(err instanceof ApiError && err.detail ? err.detail : 'Your photo could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await ask({ title: 'Remove your photo?', impact: 'Your initials will show instead. You can upload a new photo at any time.', confirmLabel: 'Remove photo' }))) return;
    setBusy(true);
    try {
      await portalFetch('/people/me/photo', { method: 'DELETE' });
      onChange(null);
      await refreshProfile();
      toast('Your photo has been removed.');
    } catch {
      setError("We couldn't remove your photo. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (cam) {
    return (
      <div className="mt-6 flex flex-col items-center gap-3 sm:items-start">
        <div className="relative overflow-hidden rounded-md bg-ink" style={{ width: VIEW, height: VIEW }}>
          <video ref={video} autoPlay playsInline muted className="h-full w-full object-cover" style={{ transform: 'scaleX(-1)' }} />
          <div className="pointer-events-none absolute inset-0 rounded-full" style={{ boxShadow: '0 0 0 200px rgba(255,255,255,0.55)' }} />
        </div>
        <p className="text-sm text-ink-soft">Look at the camera, then take the photo. You can move and zoom it next.</p>
        <div className="flex gap-2">
          <Button type="button" intent="primary" size="sm" onClick={takeShot}>
            <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" /> Take photo
          </Button>
          <Button type="button" intent="secondary" size="sm" onClick={() => setCam(null)}>Cancel</Button>
        </div>
      </div>
    );
  }

  if (img) {
    return (
      <div className="mt-6 flex flex-col items-center gap-3 sm:items-start">
        <div
          className="relative touch-none select-none overflow-hidden rounded-md bg-ink/5"
          style={{ width: VIEW, height: VIEW, cursor: 'grab' }}
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, ox: off.x, oy: off.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setOff(clamp(d.ox + e.clientX - d.x, d.oy + e.clientY - d.y));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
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
        <label className="flex items-center gap-2 text-sm text-ink-soft" style={{ width: VIEW }}>
          Zoom
          <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1" aria-label="Zoom" />
        </label>
        <p className="text-sm text-ink-soft">Drag to move the photo inside the circle.</p>
        {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
        <div className="flex gap-2">
          <Button type="button" intent="primary" size="sm" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save photo'}</Button>
          <Button type="button" intent="secondary" size="sm" onClick={close} disabled={busy}>Cancel</Button>
        </div>
      </div>
    );
  }

  const item = 'flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] text-ink hover:bg-ink/5 focus:bg-ink/5 focus:outline-none';
  return (
    <div className="mt-6 flex flex-wrap items-center gap-4">
      <div className="relative" ref={menuRef}>
        <Avatar firstName={firstName} lastName={lastName} photoUrl={photoUrl} size="xl" />
        {canUpload && !adultsOnly && (
          <>
            <button
              type="button"
              aria-label={photoUrl ? 'Change or remove photo' : 'Add a photo'}
              aria-haspopup="menu"
              aria-expanded={menu}
              onClick={() => setMenu((m) => !m)}
              disabled={busy}
              className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-midnight text-ivory shadow hover:bg-midnight-deep disabled:opacity-60"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </button>
            {menu && (
              <div role="menu" className="absolute left-0 top-full z-20 mt-2 w-56 overflow-hidden rounded-xl border border-ink/10 bg-white py-1 shadow-lg">
                <button type="button" role="menuitem" className={item} onClick={() => { setMenu(false); camera(); }}>
                  <Camera className="h-5 w-5 text-ink-soft" aria-hidden="true" /> Camera
                </button>
                <button type="button" role="menuitem" className={item} onClick={() => { setMenu(false); pick.current?.click(); }}>
                  <ImageIcon className="h-5 w-5 text-ink-soft" aria-hidden="true" /> Photos
                </button>
                {photoUrl && (
                  <>
                    <div className="my-1 border-t border-ink/10" />
                    <button type="button" role="menuitem" className={item} onClick={() => { setMenu(false); remove(); }}>
                      <Trash2 className="h-5 w-5 text-ink-soft" aria-hidden="true" /> Remove photo
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
      {adultsOnly ? (
        <p className="text-sm text-ink-soft">Profile photos are for members aged 18 and over.</p>
      ) : canUpload ? (
        <div className="flex max-w-sm flex-col gap-1">
          <p className="text-[15px] font-medium text-ink">{photoUrl ? 'Your photo' : 'Add a photo'}</p>
          <p className="text-sm text-ink-soft">Tap + to take a photo or choose one. Seen only by you, your household, people in your fellowships and departments, and the pastors. Never on the public website.</p>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <input ref={pick} type="file" accept="image/*" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
          <input ref={snap} type="file" accept="image/*" capture="user" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      ) : null}
    </div>
  );
}
