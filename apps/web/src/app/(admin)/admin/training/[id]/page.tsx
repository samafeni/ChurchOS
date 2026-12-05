'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Container, Card, CardHeader, CardBody, Input, Textarea, Button, Badge, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { CourseInvites } from '@/components/admin/CourseInvites';

interface Lesson {
  id: string;
  order: number;
  title: string;
  bunnyVideoId: string | null;
  articleContent: string | null;
}

interface CourseDetail {
  id: string;
  name: string;
  description: string | null;
  isPublished: boolean;
  requiresInvitation: boolean;
  lessons: Lesson[];
}

interface AbandonedEnrollment {
  id: string;
  lastActivityAt: string;
  person: { id: string; firstName: string; lastName: string; email: string };
}

export default function AdminCourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { portalFetch } = usePortalApi();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [abandoned, setAbandoned] = useState<AbandonedEnrollment[] | null>(null);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const [courses, abandonedData] = await Promise.all([
      portalFetch<CourseDetail[]>('/training/courses'),
      portalFetch<AbandonedEnrollment[]>(`/training/courses/${id}/abandoned`),
    ]);
    const found = courses.find((c) => c.id === id);
    if (found) setCourse(found);
    setAbandoned(abandonedData);
  }, [portalFetch, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleDetailsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    const formData = new FormData(event.currentTarget);
    await portalFetch(`/training/courses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: formData.get('name'),
        description: formData.get('description') || undefined,
        requiresInvitation: formData.get('requiresInvitation') === 'on',
      }),
    });
    setSaved(true);
    await load();
  }

  async function togglePublish() {
    if (!course) return;
    await portalFetch(`/training/courses/${id}`, { method: 'PATCH', body: JSON.stringify({ isPublished: !course.isPublished }) });
    await load();
  }

  async function handleAddLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    await portalFetch(`/training/courses/${id}/lessons`, {
      method: 'POST',
      body: JSON.stringify({
        title: formData.get('title'),
        bunnyVideoId: formData.get('bunnyVideoId') || undefined,
        articleContent: formData.get('articleContent') || undefined,
      }),
    });
    form.reset();
    await load();
  }

  if (!course || !abandoned) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading course" />
      </Container>
    );
  }

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">{course.name}</h1>
          <Badge tone={course.isPublished ? 'green' : 'neutral'} className="mt-2">
            {course.isPublished ? 'Published' : 'Draft'}
          </Badge>
        </div>
        <Button intent={course.isPublished ? 'secondary' : 'primary'} onClick={togglePublish}>
          {course.isPublished ? 'Unpublish' : 'Publish'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Details</h2>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleDetailsSubmit} className="flex flex-col gap-4">
            <Input name="name" label="Course name" defaultValue={course.name} required />
            <Textarea name="description" label="Description" defaultValue={course.description ?? ''} />
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" name="requiresInvitation" defaultChecked={course.requiresInvitation} className="h-4 w-4 rounded border-ink/20" />
              Invitation only
            </label>
            {saved && <p className="text-sm text-green-700">Saved.</p>}
            <div>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Lessons</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {course.lessons.length === 0 ? (
            <p className="text-sm text-ink-soft">No lessons yet.</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {course.lessons.map((lesson) => (
                <li key={lesson.id} className="rounded-md border border-ink/10 p-3">
                  <p className="font-medium text-ink">{lesson.order}. {lesson.title}</p>
                  {lesson.bunnyVideoId && <p className="text-sm text-ink-soft">Video: {lesson.bunnyVideoId}</p>}
                </li>
              ))}
            </ol>
          )}

          <form onSubmit={handleAddLesson} className="flex flex-col gap-3 border-t border-ink/10 pt-4">
            <Input name="title" label="Lesson title" required />
            <Input name="bunnyVideoId" label="Bunny.net video ID (optional)" />
            <Textarea name="articleContent" label="Article content (optional)" />
            <div>
              <Button type="submit">Add Lesson</Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <CourseInvites courseId={course.id} inviteOnly={course.requiresInvitation} />

      <Card>
        <CardHeader>
          <h2 className="font-display text-lg font-semibold text-ink">Abandoned (14+ days inactive)</h2>
        </CardHeader>
        <CardBody>
          {abandoned.length === 0 ? (
            <p className="text-sm text-ink-soft">No abandoned enrollments.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {abandoned.map((enrollment) => (
                <li key={enrollment.id} className="text-sm text-ink-soft">
                  {enrollment.person.firstName} {enrollment.person.lastName} · {enrollment.person.email}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </Container>
  );
}
