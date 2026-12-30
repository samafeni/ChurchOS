'use client';

import { church } from '@churchos/church-config';
import { useEffect, useState } from 'react';
import { BellRing, Download, Share, Smartphone, SquarePlus, X } from 'lucide-react';
import { Button } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { PushState, pushState, subscribePush, unsubscribePush, useAppInstall } from '@/lib/app-install';

const HIDE_KEY = 'rccgcpc-app-card-hidden';

/**
 * "Get the church app" and "Turn on alerts". `compact` is the dismissible card on the portal home;
 * the full version sits in Settings.
 */
export function AppCard({ compact = false }: { compact?: boolean }) {
  const app = useAppInstall();
  const { portalFetch } = usePortalApi();
  const [push, setPush] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);

  useEffect(() => {
    try {
      setHidden(compact && localStorage.getItem(HIDE_KEY) === '1');
    } catch {
      /* private mode */
    }
  }, [compact]);
  useEffect(() => {
    if (app.ready) pushState(app.platform, app.installed).then(setPush).catch(() => setPush('unsupported'));
  }, [app.ready, app.platform, app.installed]);

  async function turnOn() {
    setBusy(true);
    setMsg(null);
    try {
      const { publicKey } = await portalFetch<{ publicKey: string }>('/push/public-key');
      const sub = await subscribePush(publicKey);
      if (!sub) {
        setMsg('Alerts were not allowed. You can allow them in your phone or browser settings.');
        setPush(Notification.permission === 'denied' ? 'blocked' : 'off');
        return;
      }
      await portalFetch('/push/subscribe', { method: 'POST', body: JSON.stringify(sub) });
      setPush('on');
      setMsg('Alerts are on for this device.');
    } catch {
      setMsg('Could not turn on alerts. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const endpoint = await unsubscribePush();
      if (endpoint) await portalFetch('/push/subscribe', { method: 'DELETE', body: JSON.stringify({ endpoint }) });
      setPush('off');
      setMsg('Alerts are off for this device.');
    } finally {
      setBusy(false);
    }
  }

  if (!app.ready || push === null) return null;
  const needInstall = !app.installed && app.platform !== 'desktop';
  const needAlerts = push === 'off' || push === 'needs-install';
  if (compact && (hidden || (!needInstall && !needAlerts))) return null;

  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(HIDE_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="relative flex flex-col gap-3 rounded-xl border border-navy/15 bg-white p-4">
      {compact && (
        <button type="button" onClick={hide} aria-label="Hide" className="absolute right-2 top-2 rounded-lg p-1.5 text-ink-soft hover:bg-ink/5"><X className="h-4 w-4" aria-hidden /></button>
      )}
      <div className="flex items-start gap-3 pr-6">
        <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-navy" aria-hidden />
        <div>
          <p className="font-semibold text-ink">{app.installed ? 'The church app' : 'Get the church app'}</p>
          <p className="text-[15px] text-ink-soft">
            {app.installed
              ? 'You are using the app. Turn on alerts to hear about service checks, reminders and church messages straight away.'
              : `Add ${church.app.shortName} to your home screen: it opens like an app, and you can get alerts for service checks, reminders and church messages.`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {!app.installed && app.canPrompt && (
          <Button type="button" size="sm" onClick={() => app.install()}><Download className="h-4 w-4" aria-hidden /> Install the app</Button>
        )}
        {!app.installed && app.platform === 'ios' && (
          <Button type="button" size="sm" onClick={() => setIosHelp((v) => !v)}><SquarePlus className="h-4 w-4" aria-hidden /> Add to Home Screen</Button>
        )}
        {push === 'off' && <Button type="button" size="sm" intent={app.installed || app.platform === 'desktop' ? 'primary' : 'secondary'} onClick={turnOn} disabled={busy}><BellRing className="h-4 w-4" aria-hidden /> Turn on alerts</Button>}
        {push === 'on' && !compact && <Button type="button" size="sm" intent="secondary" onClick={turnOff} disabled={busy}>Turn off alerts on this device</Button>}
      </div>

      {iosHelp && (
        <ol className="list-decimal space-y-1 rounded-lg bg-navy-50 py-3 pl-9 pr-4 text-[15px] text-ink">
          {!app.iosSafari && <li>Open {church.domain} in <strong>Safari</strong>.</li>}
          <li>Tap the <Share className="inline h-4 w-4" aria-label="Share" /> Share button at the bottom of the screen.</li>
          <li>Scroll down and tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li>
          <li>Open the app from your home screen and tap <strong>Turn on alerts</strong>.</li>
        </ol>
      )}
      {push === 'needs-install' && !iosHelp && <p className="text-sm text-ink-soft">On iPhone, alerts work once the app is on your home screen.</p>}
      {push === 'blocked' && <p className="text-sm text-ink-soft">Alerts are blocked for this site. Allow notifications for {church.domain} in your phone or browser settings.</p>}
      {push === 'on' && compact && <p className="text-sm text-green-700">Alerts are on.</p>}
      {msg && <p className="text-sm text-ink" role="status">{msg}</p>}
    </div>
  );
}
