'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Button, Input, Textarea, Select, Card, CardBody, EmptyState } from '@/components/ui';
import { apiFetch } from '@/services/api-client';
import { Sparkles } from 'lucide-react';
import { church } from '@churchos/church-config';

export function TestimonyForm() {
  const [type, setType] = useState<'WRITTEN' | 'VIDEO'>('WRITTEN');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // From the "share your testimony" email for an answered prayer.
  const [prayerToken, setPrayerToken] = useState<string | null>(null);
  useEffect(() => setPrayerToken(new URLSearchParams(window.location.search).get('prayer')), []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      await apiFetch('/testimonies', {
        method: 'POST',
        body: JSON.stringify({
          type,
          content: type === 'WRITTEN' ? formData.get('content') : undefined,
          videoUrl: type === 'VIDEO' ? formData.get('videoUrl') : undefined,
          isAnonymous: formData.get('isAnonymous') === 'on',
          prayerToken: prayerToken ?? undefined,
        }),
      });
      setSubmitted(true);
    } catch {
      setError('Something went wrong submitting your testimony — please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <EmptyState
        icon={<Sparkles className="h-8 w-8 text-gold-700" />}
        title="Thank you for sharing"
        description="Your testimony is with our team for review before it goes live."
      />
    );
  }

  return (
    <Card>
      <CardBody>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Select
            label="How would you like to share?"
            value={type}
            onChange={(e) => setType(e.target.value as 'WRITTEN' | 'VIDEO')}
            options={[
              { value: 'WRITTEN', label: 'Written' },
              { value: 'VIDEO', label: 'Video link' },
            ]}
          />

          {type === 'WRITTEN' ? (
            <Textarea name="content" label="Your testimony" required rows={6} />
          ) : (
            <Input name="videoUrl" label="Video link (YouTube, Bunny.net, etc.)" required />
          )}

          <label className="flex items-center gap-2 text-[15px] text-ink">
            <input type="checkbox" name="isAnonymous" className="h-4 w-4 rounded border-ink/30" />
            Share anonymously as &ldquo;A member of {church.name}&rdquo;
          </label>

          {error && <p className="text-[15px] text-red-700">{error}</p>}

          <Button type="submit" intent="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting…' : 'Share Testimony'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
