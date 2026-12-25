'use client';

import { ChangeEvent, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useAuth, ApiError } from '@/lib/auth-context';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmDialog';

// The member's own photo on My profile. The picture is cropped to a centred
// square and shrunk in the browser before it's sent, so it uploads quickly.
// Only the member, people in their fellowships/departments and Super Admins
// can see it; it is never shown on the public website.
const SIZE = 480;
const MAX_CHARS = 95_000; // stays under the API's request limit

async function toSmallSquare(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('unreadable'));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    for (const [px, q] of [[SIZE, 0.85], [SIZE, 0.7], [360, 0.7], [280, 0.6]] as const) {
      const canvas = document.createElement('canvas');
      canvas.width = px;
      canvas.height = px;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, px, px);
      ctx.drawImage(img, sx, sy, side, side, 0, 0, px, px);
      const data = canvas.toDataURL('image/jpeg', q);
      if (data.length <= MAX_CHARS) return data;
    }
    throw new Error('too big');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProfilePhoto({ firstName, lastName, photoUrl, canUpload, onChange }: {
  firstName: string;
  lastName: string;
  photoUrl: string | null | undefined;
  canUpload: boolean;
  onChange: (photoUrl: string | null) => void;
}) {
  const { portalFetch } = usePortalApi();
  const { refreshProfile } = useAuth();
  const toast = useToast();
  const ask = useConfirm();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) return setError('Please choose a photo.');
    setBusy(true);
    try {
      const dataUrl = await toSmallSquare(file);
      const r = await portalFetch<{ photoUrl: string | null }>('/people/me/photo', { method: 'POST', body: JSON.stringify({ dataUrl }) });
      onChange(r.photoUrl);
      await refreshProfile();
      toast('Your photo has been saved.');
    } catch (err) {
      setError(err instanceof ApiError && err.detail ? err.detail : "We couldn't use that photo. Please try another one.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!(await ask({ title: 'Remove your photo?', impact: 'Your initials will show instead.', confirmLabel: 'Remove photo' }))) return;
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

  return (
    <div className="mt-6 flex items-center gap-4">
      <Avatar firstName={firstName} lastName={lastName} photoUrl={photoUrl} size="xl" />
      {canUpload ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" intent="secondary" onClick={() => input.current?.click()} disabled={busy}>
              <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" />
              {busy ? 'Saving…' : photoUrl ? 'Change photo' : 'Upload photo'}
            </Button>
            {photoUrl && (
              <Button type="button" size="sm" intent="ghost" onClick={remove} disabled={busy}>
                <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-ink-soft">Seen only by you, people in your fellowships and departments, and the pastors. Never on the public website.</p>
          {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
          <input ref={input} type="file" accept="image/*" className="hidden" onChange={pick} />
        </div>
      ) : null}
    </div>
  );
}
