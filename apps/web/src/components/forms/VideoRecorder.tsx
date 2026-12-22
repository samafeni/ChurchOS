'use client';

import { useEffect, useRef, useState } from 'react';
import { Circle, RotateCcw, Square, Upload, Video } from 'lucide-react';
import { Button } from '@/components/ui';

export const MAX_SECONDS = 180;
const MAX_BYTES = 300 * 1024 * 1024;
// iPhones record MP4; Android and laptops record WebM.
const TYPES = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * Record a short video with the phone or laptop camera, or pick one
 * already on the phone. Hands the finished video back through onChange.
 */
export function VideoRecorder({ onChange }: { onChange: (video: Blob | null) => void }) {
  const [mode, setMode] = useState<'idle' | 'camera' | 'recording' | 'done'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const live = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  const capture = useRef<HTMLInputElement>(null);

  function stopCamera() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (timer.current) clearInterval(timer.current);
  }
  useEffect(() => () => stopCamera(), []);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function acceptVideo(blob: Blob) {
    if (blob.size > MAX_BYTES) {
      setError('That video is too large. Please keep it under 3 minutes.');
      return;
    }
    setPreviewUrl(URL.createObjectURL(blob));
    setMode('done');
    onChange(blob);
  }

  async function openCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      // Some in-app browsers can't use the camera here: let the phone record it instead.
      capture.current?.click();
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
      setMode('camera');
      requestAnimationFrame(() => {
        if (live.current) {
          live.current.srcObject = stream.current;
          live.current.play().catch(() => {});
        }
      });
    } catch {
      setError('We could not open your camera. Allow camera and microphone access, or tap "Choose a video" to use your phone\'s camera app.');
    }
  }

  function start() {
    if (!stream.current) return;
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream.current, mimeType ? { mimeType, videoBitsPerSecond: 2_500_000 } : undefined);
    chunks.current = [];
    rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
    rec.onstop = () => {
      stopCamera();
      acceptVideo(new Blob(chunks.current, { type: (rec.mimeType || 'video/webm').split(';')[0] }));
    };
    recorder.current = rec;
    rec.start(1000);
    setSeconds(0);
    setMode('recording');
    const began = Date.now();
    timer.current = setInterval(() => {
      const s = (Date.now() - began) / 1000;
      setSeconds(s);
      if (s >= MAX_SECONDS) stop();
    }, 250);
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
  }

  function again() {
    onChange(null);
    setPreviewUrl(null);
    setMode('idle');
  }

  function chosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setError('Please choose a video.');
      return;
    }
    setError(null);
    acceptVideo(file);
  }

  return (
    <div className="flex flex-col gap-3">
      <input ref={pick} type="file" accept="video/*" className="hidden" onChange={chosen} />
      <input ref={capture} type="file" accept="video/*" capture="user" className="hidden" onChange={chosen} />

      {mode === 'idle' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button type="button" size="lg" onClick={openCamera}>
            <Video className="mr-2 h-5 w-5" aria-hidden /> Record now
          </Button>
          <Button type="button" size="lg" intent="secondary" onClick={() => pick.current?.click()}>
            <Upload className="mr-2 h-5 w-5" aria-hidden /> Choose a video
          </Button>
        </div>
      )}

      {(mode === 'camera' || mode === 'recording') && (
        <div className="overflow-hidden rounded-2xl bg-black">
          <video ref={live} muted playsInline className="aspect-video w-full -scale-x-100 object-cover" />
          <div className="flex items-center justify-between gap-3 bg-midnight px-4 py-3 text-white">
            {mode === 'camera' ? (
              <>
                <span className="text-[15px]">Up to {mmss(MAX_SECONDS)}</span>
                <Button type="button" intent="accent" onClick={start}>
                  <Circle className="mr-2 h-4 w-4 fill-red-600 text-red-600" aria-hidden /> Start recording
                </Button>
              </>
            ) : (
              <>
                <span className="flex items-center gap-2 font-display text-[20px]" aria-live="polite">
                  <span className="h-3 w-3 animate-pulse rounded-full bg-red-500" aria-hidden /> {mmss(seconds)} / {mmss(MAX_SECONDS)}
                </span>
                <Button type="button" intent="accent" onClick={stop}>
                  <Square className="mr-2 h-4 w-4 fill-current" aria-hidden /> Stop
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {mode === 'done' && previewUrl && (
        <div className="flex flex-col gap-2">
          <video src={previewUrl} controls playsInline className="aspect-video w-full rounded-2xl bg-black" />
          <Button type="button" intent="secondary" onClick={again}>
            <RotateCcw className="mr-2 h-4 w-4" aria-hidden /> Record or choose again
          </Button>
        </div>
      )}

      {error && <p className="text-[15px] text-red-700">{error}</p>}
    </div>
  );
}
