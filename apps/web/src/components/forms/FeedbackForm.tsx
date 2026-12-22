'use client';

import { FormEvent, useState } from 'react';
import { MessageSquareHeart } from 'lucide-react';
import { Button, Input, Select, Textarea, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch, ApiError } from '@/services/api-client';

type Send = <T>(path: string, init?: RequestInit) => Promise<T>;

const TOPICS = [
  { value: 'GENERAL', label: 'General' },
  { value: 'SERMON', label: 'Sunday service or sermon' },
  { value: 'EVENT', label: 'An event' },
  { value: 'TRAINING', label: 'Training' },
  { value: 'PORTAL', label: 'Website or portal' },
];

// Feedback for the pastors: visitors may leave a name and email for a
// reply; anyone can stay anonymous.
export function FeedbackForm({ member = false, send }: { member?: boolean; send?: Send }) {
  const call: Send = send ?? apiFetch;
  const [anonymous, setAnonymous] = useState(false);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const f = new FormData(event.currentTarget);
    const content = ((f.get('content') as string) || '').trim();
    if (content.length < 5) return setError('Please write a little more.');
    setBusy(true);
    try {
      await call('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          type: f.get('type'),
          content,
          isAnonymous: anonymous,
          guestName: !member && !anonymous ? ((f.get('name') as string) || '').trim() || undefined : undefined,
          guestEmail: !member && !anonymous ? ((f.get('email') as string) || '').trim() || undefined : undefined,
        }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError && err.detail ? err.detail : 'Not sent. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <EmptyState
        icon={<MessageSquareHeart className="h-8 w-8 text-gold-700" />}
        title="Thank you for your feedback"
        description="The pastors read every message. It helps us serve you better."
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Select name="type" label="What is it about?" options={TOPICS} />
          <Textarea name="content" label="Your feedback" rows={6} maxLength={4000} />
          {!member && !anonymous && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input name="name" label="Your name (optional)" autoComplete="name" />
              <Input name="email" type="email" label="Email, if you'd like a reply (optional)" autoComplete="email" />
            </div>
          )}
          <label className="flex items-center gap-3 text-[15px] text-ink">
            <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="h-5 w-5 rounded border-ink/30" />
            Send anonymously
          </label>
          {error && <p className="text-[15px] text-red-700" role="alert">{error}</p>}
          <Button type="submit" size="lg" disabled={busy}>
            {busy ? 'Sending…' : 'Send feedback'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
