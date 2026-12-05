'use client';

import { useCallback, useEffect, useState } from 'react';
import { Mail, Search, X } from 'lucide-react';
import { Card, CardHeader, CardBody, Button } from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { usePortalApi } from '@/hooks/usePortalApi';
import { formatDate } from '@/lib/format';

interface Person {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
}
interface Enrolled extends Person {
  enrolledAt: string;
  completedAt: string | null;
}

// Choose who may take a course. Invited people are added to the course
// and told by email and in their portal.
export function CourseInvites({ courseId, inviteOnly }: { courseId: string; inviteOnly: boolean }) {
  const { portalFetch } = usePortalApi();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Person[]>([]);
  const [picked, setPicked] = useState<Person[]>([]);
  const [enrolled, setEnrolled] = useState<Enrolled[] | null>(null);
  const [busy, setBusy] = useState(false);

  const loadEnrolled = useCallback(() => portalFetch<Enrolled[]>(`/training/courses/${courseId}/enrolled`).then(setEnrolled), [portalFetch, courseId]);
  useEffect(() => {
    loadEnrolled();
  }, [loadEnrolled]);

  useEffect(() => {
    if (q.trim().length < 2) return setHits([]);
    const t = setTimeout(() => {
      portalFetch<{ data: Person[] }>(`/people?limit=8&q=${encodeURIComponent(q.trim())}`)
        .then((r) => setHits(r.data))
        .catch(() => setHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, portalFetch]);

  const onCourse = new Set((enrolled ?? []).map((e) => e.id));
  const add = (p: Person) => {
    if (!picked.some((x) => x.id === p.id)) setPicked((cur) => [...cur, p]);
    setQ('');
    setHits([]);
  };

  async function send() {
    setBusy(true);
    try {
      const r = await portalFetch<{ invited: number; alreadyOnCourse: number }>(`/training/courses/${courseId}/invite`, {
        method: 'POST',
        body: JSON.stringify({ personIds: picked.map((p) => p.id) }),
      });
      toast(`${r.invited} ${r.invited === 1 ? 'person' : 'people'} invited${r.alreadyOnCourse ? `, ${r.alreadyOnCourse} already on the course` : ''}.`);
      setPicked([]);
      loadEnrolled();
    } catch {
      toast('Invitations were not sent. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="font-display text-lg font-semibold text-ink">{inviteOnly ? 'Invite people' : 'Add people to this course'}</h2>
        <p className="mt-1 text-[15px] text-ink-soft">
          {inviteOnly ? 'This course is by invitation only. Members only see it once invited.' : 'Members can also join this course themselves.'}
        </p>
      </CardHeader>
      <CardBody className="flex flex-col gap-4">
        <div className="relative">
          <label className="flex h-12 items-center gap-2 rounded-xl border border-ivory-line bg-white px-3 focus-within:border-brass">
            <Search className="h-4 w-4 text-ink-soft" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find a person by name, email or phone"
              aria-label="Find a person"
              className="flex-1 bg-transparent text-[17px] focus:outline-none"
            />
          </label>
          {hits.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-ivory-line bg-white shadow-lg">
              {hits.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={onCourse.has(p.id)}
                    onClick={() => add(p)}
                    className="flex w-full justify-between px-3 py-2 text-left text-[15px] hover:bg-ivory disabled:opacity-50"
                  >
                    <span>
                      {p.firstName} {p.lastName} <span className="text-ink-soft">{p.email}</span>
                    </span>
                    {onCourse.has(p.id) && <span className="text-ink-soft">on course</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {picked.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {picked.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-3 py-1 text-[14px] text-navy">
                {p.firstName} {p.lastName}
                <button type="button" aria-label={`Remove ${p.firstName}`} onClick={() => setPicked((cur) => cur.filter((x) => x.id !== p.id))}>
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
              </span>
            ))}
            <Button intent="primary" size="sm" onClick={send} disabled={busy}>
              <Mail className="mr-1.5 h-4 w-4" aria-hidden />
              {busy ? 'Sending…' : `Invite ${picked.length}`}
            </Button>
          </div>
        )}

        <div>
          <p className="mb-2 text-[15px] font-medium text-midnight">On this course ({enrolled?.length ?? 0})</p>
          {enrolled && enrolled.length === 0 && <p className="text-[15px] text-ink-soft">No one yet.</p>}
          <ul className="flex flex-col gap-1 text-[15px]">
            {(enrolled ?? []).map((e) => (
              <li key={e.id} className="flex justify-between gap-3">
                <span>
                  {e.firstName} {e.lastName}
                </span>
                <span className="text-ink-soft">{e.completedAt ? `Completed ${formatDate(e.completedAt)}` : `Since ${formatDate(e.enrolledAt)}`}</span>
              </li>
            ))}
          </ul>
        </div>
      </CardBody>
    </Card>
  );
}
