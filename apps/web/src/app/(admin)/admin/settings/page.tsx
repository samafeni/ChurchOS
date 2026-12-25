'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Container, Card, CardHeader, CardBody, Input, Textarea, Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { MinistryNamesCard } from '@/components/admin/MinistryNamesCard';

interface Parish {
  id: string;
  name: string;
}

interface ParishSettings {
  legalName: string;
  charityNumber: string;
  tagline: string | null;
  address: string;
  bankAccountName: string | null;
  bankAccountNumber: string | null;
  bankSortCode: string | null;
  whatsappCommunityLink: string | null;
  oauthLoginEnabled: boolean;
  socialAutoPostEnabled: boolean;
  xeroReconciliationEnabled: boolean;
  whatsappBusinessApiEnabled: boolean;
  requireStaffTwoFactor: boolean;
  followUpEnabled: boolean;
}

export default function AdminSettingsPage() {
  const { portalFetch } = usePortalApi();
  const [parishId, setParishId] = useState<string | null>(null);
  const [settings, setSettings] = useState<ParishSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    try {
      const parishes = await portalFetch<Parish[]>('/parishes');
      const parish = parishes[0];
      if (!parish) return;
      setParishId(parish.id);
      const settingsData = await portalFetch<ParishSettings>(`/parishes/${parish.id}/settings`);
      setSettings(settingsData);
    } catch {
      setError('Settings are only editable by a Super Admin.');
    }
  }, [portalFetch]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parishId) return;
    setSaved(false);
    const formData = new FormData(event.currentTarget);
    await portalFetch(`/parishes/${parishId}/settings`, {
      method: 'PATCH',
      body: JSON.stringify({
        legalName: formData.get('legalName'),
        charityNumber: formData.get('charityNumber'),
        tagline: formData.get('tagline') || undefined,
        address: formData.get('address'),
        bankAccountName: formData.get('bankAccountName') || undefined,
        bankAccountNumber: formData.get('bankAccountNumber') || undefined,
        bankSortCode: formData.get('bankSortCode') || undefined,
        whatsappCommunityLink: formData.get('whatsappCommunityLink') || undefined,
        oauthLoginEnabled: formData.get('oauthLoginEnabled') === 'on',
        socialAutoPostEnabled: formData.get('socialAutoPostEnabled') === 'on',
        xeroReconciliationEnabled: formData.get('xeroReconciliationEnabled') === 'on',
        whatsappBusinessApiEnabled: formData.get('whatsappBusinessApiEnabled') === 'on',
        requireStaffTwoFactor: formData.get('requireStaffTwoFactor') === 'on',
        followUpEnabled: formData.get('followUpEnabled') === 'on',
      }),
    });
    setSaved(true);
    await load();
  }

  if (error) {
    return (
      <Container className="py-8">
        <p className="text-sm text-red-700">{error}</p>
      </Container>
    );
  }

  if (!settings) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading settings" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">Settings</h1>

      <MinistryNamesCard />

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Church Profile</h2>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input name="legalName" label="Legal name" defaultValue={settings.legalName} required />
            <Input name="charityNumber" label="Charity number" defaultValue={settings.charityNumber} required />
            <Input name="tagline" label="Tagline" defaultValue={settings.tagline ?? ''} />
            <Textarea name="address" label="Address" defaultValue={settings.address} required />

            <p className="mt-2 text-sm font-medium text-ink">Bank Details</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input name="bankAccountName" label="Account name" defaultValue={settings.bankAccountName ?? ''} />
              <Input name="bankAccountNumber" label="Account number" defaultValue={settings.bankAccountNumber ?? ''} />
              <Input name="bankSortCode" label="Sort code" defaultValue={settings.bankSortCode ?? ''} />
            </div>

            <Input name="whatsappCommunityLink" label="WhatsApp community link" defaultValue={settings.whatsappCommunityLink ?? ''} />

            <p className="mt-2 text-sm font-medium text-ink">Follow-up</p>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input type="checkbox" name="followUpEnabled" defaultChecked={settings.followUpEnabled} className="mt-0.5 h-4 w-4 rounded border-ink/20" />
              <span>
                Automatic follow-up is on
                <span className="block text-ink-soft">
                  New members get a caring message each Saturday for 12 weeks and invitations to Foundation Class, then Baptism Class, then Workers in Training. People who asked for prayer get a monthly check-in, and an invitation to share their testimony once it is answered. Sent by email, portal and text, from 9am.
                </span>
              </span>
            </label>

            <p className="mt-2 text-sm font-medium text-ink">Security</p>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input type="checkbox" name="requireStaffTwoFactor" defaultChecked={settings.requireStaffTwoFactor} className="mt-0.5 h-4 w-4 rounded border-ink/20" />
              <span>
                Require two-step sign-in for staff
                <span className="block text-ink-soft">Admins, Minister in charge and Finance must set up an authenticator app before their admin access works. A Super Admin can reset a lost phone from the person&apos;s page.</span>
              </span>
            </label>

            <p className="mt-2 text-sm font-medium text-ink">Integration Feature Flags</p>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="oauthLoginEnabled" defaultChecked={settings.oauthLoginEnabled} className="h-4 w-4 rounded border-ink/20" />
              Google/Facebook OAuth login
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="socialAutoPostEnabled" defaultChecked={settings.socialAutoPostEnabled} className="h-4 w-4 rounded border-ink/20" />
              Social media auto-post
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="xeroReconciliationEnabled" defaultChecked={settings.xeroReconciliationEnabled} className="h-4 w-4 rounded border-ink/20" />
              Xero reconciliation
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="whatsappBusinessApiEnabled" defaultChecked={settings.whatsappBusinessApiEnabled} className="h-4 w-4 rounded border-ink/20" />
              WhatsApp Business API
            </label>

            {saved && <p className="text-sm text-green-700">Saved.</p>}
            <div>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </Container>
  );
}
