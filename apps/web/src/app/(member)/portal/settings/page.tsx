'use client';

import { FormEvent, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Container, Card, CardBody, Button, Input, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { AppCard } from '@/components/app/AppCard';

const NOTIFICATION_TYPES = ['FOLLOW_UP', 'TRAINING', 'PRAYER', 'GIVING', 'EVENT', 'ANNOUNCEMENT', 'BIRTHDAY_ANNIVERSARY'] as const;
const CHANNELS = ['EMAIL', 'SMS', 'PORTAL'] as const;

const TYPE_LABEL: Record<(typeof NOTIFICATION_TYPES)[number], string> = {
  FOLLOW_UP: 'Keeping in touch from the pastors',
  TRAINING: 'Training',
  PRAYER: 'Prayer (including check-ins on my requests)',
  GIVING: 'Giving',
  EVENT: 'Events',
  ANNOUNCEMENT: 'Announcements',
  BIRTHDAY_ANNIVERSARY: 'Birthday & wedding anniversary greetings to me',
};

type Preferences = Partial<Record<(typeof NOTIFICATION_TYPES)[number], (typeof CHANNELS)[number][]>> & { SHARE_CELEBRATIONS?: string[]; SERVICE_REMINDERS?: string[] };

export default function SettingsPage() {
  const { portalFetch } = usePortalApi();
  const { person, reloadSession } = useAuth();
  const router = useRouter();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Saves everything we hold as a JSON file on the member's device.
  async function downloadMyData() {
    setDownloading(true);
    setDownloadError(null);
    try {
      const data = await portalFetch<unknown>('/people/me/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rccg-carlisle-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError('Could not prepare your data. Please try again in a minute.');
    } finally {
      setDownloading(false);
    }
  }
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [savedPrefs, setSavedPrefs] = useState(false);

  const [twoFactorSetup, setTwoFactorSetup] = useState<{ secret: string; qrDataUri: string } | null>(null);
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);
  const [twoFactorConfirmed, setTwoFactorConfirmed] = useState(false);

  useEffect(() => {
    portalFetch<Preferences>('/notifications/me/preferences').then(setPreferences);
  }, [portalFetch]);

  function toggleChannel(type: (typeof NOTIFICATION_TYPES)[number], channel: (typeof CHANNELS)[number]) {
    setPreferences((prev) => {
      const current = prev?.[type] ?? [];
      const next = current.includes(channel) ? current.filter((c) => c !== channel) : [...current, channel];
      return { ...prev, [type]: next };
    });
  }

  async function savePreferences() {
    await portalFetch('/notifications/me/preferences', { method: 'PATCH', body: JSON.stringify(preferences) });
    setSavedPrefs(true);
    setTimeout(() => setSavedPrefs(false), 2000);
  }

  async function beginTwoFactorSetup() {
    const result = await portalFetch<{ secret: string; qrDataUri: string }>('/auth/2fa/enable', { method: 'POST' });
    setTwoFactorSetup(result);
  }

  async function confirmTwoFactor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTwoFactorError(null);
    const code = new FormData(event.currentTarget).get('code') as string;
    try {
      await portalFetch('/auth/2fa/verify', { method: 'POST', body: JSON.stringify({ code }) });
      setTwoFactorConfirmed(true);
      setTwoFactorSetup(null);
      // Staff waiting on this get their admin access straight away.
      if (person?.staffSetupRequired) {
        const me = await reloadSession();
        if (me && !me.staffSetupRequired) router.push('/admin');
      }
    } catch {
      setTwoFactorError('Incorrect code — please try again.');
    }
  }

  if (!preferences) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading settings" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Settings</h1>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Account</h2>
        <Card>
          <CardBody>
            <p className="text-sm text-ink-soft">
              To change your password,{' '}
              <Link href="/forgot-password" className="font-medium text-navy hover:underline">
                request a reset link
              </Link>
              . Name, email, and date of birth changes go through{' '}
              <Link href="/contact" className="font-medium text-navy hover:underline">
                Contact
              </Link>
              .
            </p>
          </CardBody>
        </Card>
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Two-Factor Authentication</h2>
        {person?.staffSetupRequired && (
          <p className="mb-3 rounded-md border border-brass/40 bg-brass-light/20 px-4 py-3 text-[15px] text-midnight">
            Your staff account needs two-step sign-in before the admin dashboard opens. Set it up below with Microsoft Authenticator or Google Authenticator.
          </p>
        )}
        <Card>
          <CardBody className="flex flex-col gap-4">
            {twoFactorConfirmed ? (
              <p className="text-sm text-green-700">Two-factor authentication is now enabled.</p>
            ) : twoFactorSetup ? (
              <form onSubmit={confirmTwoFactor} className="flex flex-col gap-4">
                <p className="text-sm text-ink-soft">Scan this QR code with your authenticator app, then enter the 6-digit code.</p>
                <Image src={twoFactorSetup.qrDataUri} alt="2FA QR code" width={160} height={160} unoptimized />
                <Input name="code" label="Verification code" required maxLength={6} />
                {twoFactorError && <p className="text-sm text-red-700">{twoFactorError}</p>}
                <Button type="submit" intent="primary" className="self-start">
                  Confirm
                </Button>
              </form>
            ) : (
              <>
                <p className="text-sm text-ink-soft">Add an extra layer of security to your account.</p>
                <Button intent="secondary" className="self-start" onClick={beginTwoFactorSetup}>
                  Enable 2FA
                </Button>
              </>
            )}
          </CardBody>
        </Card>
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Church app</h2>
        <AppCard />
      </section>
      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Notification Preferences</h2>
        <Card>
          <CardBody>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="pb-2 text-left font-medium text-ink-soft">Type</th>
                  {CHANNELS.map((channel) => (
                    <th key={channel} className="pb-2 text-center font-medium text-ink-soft">
                      {channel === 'SMS' ? 'Text' : channel === 'EMAIL' ? 'Email' : 'Portal'}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {NOTIFICATION_TYPES.map((type) => (
                  <tr key={type} className="border-t border-ink/10">
                    <td className="py-2 text-ink">{TYPE_LABEL[type]}</td>
                    {CHANNELS.map((channel) => (
                      <td key={channel} className="py-2 text-center">
                        <input
                          type="checkbox"
                          checked={preferences[type]?.includes(channel) ?? false}
                          onChange={() => toggleChannel(type, channel)}
                          className="h-4 w-4 rounded border-ink/30"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <label className="mt-4 flex items-start gap-3 border-t border-ink/10 pt-4 text-[15px] text-ink">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 rounded border-ink/30"
                checked={(preferences.SHARE_CELEBRATIONS ?? ['ON']).includes('ON')}
                onChange={(e) => setPreferences((prev) => ({ ...prev, SHARE_CELEBRATIONS: e.target.checked ? ['ON'] : [] }))}
              />
              <span>
                Let the church family know about my birthday and wedding anniversary
                <span className="block text-sm text-ink-soft">
                  On the day, members get an email and the church WhatsApp community a message, inviting them to greet you. Only your name is shared, never your age or the year.
                </span>
              </span>
            </label>
            <label className="mt-4 flex items-start gap-3 border-t border-ink/10 pt-4 text-[15px] text-ink">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 rounded border-ink/30"
                checked={(preferences.SERVICE_REMINDERS ?? ['WHATSAPP']).includes('WHATSAPP')}
                onChange={(e) => setPreferences((prev) => ({ ...prev, SERVICE_REMINDERS: e.target.checked ? ['WHATSAPP'] : [] }))}
              />
              <span>
                Remind me on WhatsApp before services
                <span className="block text-sm text-ink-soft">
                  On Saturday evening for Sunday, and on Wednesday afternoon with the link to the 7pm midweek service. Sent to the mobile number in your profile. On for everyone: untick it here, or reply STOP on WhatsApp, to stop.
                </span>
              </span>
            </label>
            <Button intent="primary" size="sm" className="mt-4" onClick={savePreferences}>
              Save Preferences
            </Button>
            {savedPrefs && <p className="mt-2 text-sm text-green-700">Saved.</p>}
          </CardBody>
        </Card>
      </section>

      <section>
        <h2 className="mb-3 font-display text-lg font-semibold text-ink">Data &amp; Privacy</h2>
        <Card>
          <CardBody>
            <div className="flex flex-col gap-3">
              <p className="text-sm text-ink-soft">
                Download a copy of the personal data we hold about you: your profile, household, prayer requests, appointments, bookings, certificates, settings and sign-in history.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Button intent="secondary" onClick={downloadMyData} disabled={downloading}>
                  {downloading ? 'Preparing…' : 'Download my data'}
                </Button>
                {downloadError && <span className="text-sm text-red-700">{downloadError}</span>}
              </div>
              <p className="text-sm text-ink-soft">
                Pastoral care notes, and closing your account, go through the{' '}
                <Link href="/contact" className="font-medium text-navy hover:underline">
                  church office
                </Link>
                .
              </p>
            </div>
          </CardBody>
        </Card>
      </section>
    </Container>
  );
}
