'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Container, Card, CardBody, Button, Badge, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface CourseWithEnrollment {
  id: string;
  name: string;
  description: string | null;
  requiresInvitation: boolean;
  lessons: { id: string }[];
  enrollments: { completedAt: string | null; lessonProgress: { completedAt: string | null }[] }[];
}

export default function MyTrainingPage() {
  const { portalFetch } = usePortalApi();
  const [courses, setCourses] = useState<CourseWithEnrollment[] | null>(null);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);

  async function reload() {
    const data = await portalFetch<CourseWithEnrollment[]>('/training/courses');
    setCourses(data);
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enroll(courseId: string) {
    setEnrollingId(courseId);
    try {
      await portalFetch(`/training/courses/${courseId}/enroll`, { method: 'POST' });
      await reload();
    } finally {
      setEnrollingId(null);
    }
  }

  if (!courses) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading training" />
      </Container>
    );
  }

  const active = courses.filter((c) => c.enrollments[0] && !c.enrollments[0].completedAt);
  const completed = courses.filter((c) => c.enrollments[0]?.completedAt);
  const available = courses.filter((c) => c.enrollments.length === 0);

  function ProgressBar({ course }: { course: CourseWithEnrollment }) {
    const total = course.lessons.length;
    const done = course.enrollments[0]?.lessonProgress.filter((p) => p.completedAt).length ?? 0;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    return (
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-50">
        <div className="h-full bg-navy" style={{ width: `${percent}%` }} />
      </div>
    );
  }

  return (
    <Container className="flex flex-col gap-8 py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">My Training</h1>

      {active.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Active</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {active.map((course) => (
              <Link key={course.id} href={`/portal/training/${course.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardBody>
                    <p className="font-medium text-ink">{course.name}</p>
                    <ProgressBar course={course} />
                  </CardBody>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {available.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Available</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {available.map((course) => (
              <Card key={course.id}>
                <CardBody className="flex flex-col gap-2">
                  <p className="font-medium text-ink">{course.name}</p>
                  {course.description && <p className="text-sm text-ink-soft">{course.description}</p>}
                  <Button intent="accent" size="sm" className="self-start" disabled={enrollingId === course.id} onClick={() => enroll(course.id)}>
                    {enrollingId === course.id ? 'Enrolling…' : 'Enroll'}
                  </Button>
                </CardBody>
              </Card>
            ))}
          </div>
        </section>
      )}

      {completed.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Completed</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {completed.map((course) => (
              <Link key={course.id} href={`/portal/training/${course.id}`}>
                <Card className="h-full transition-shadow hover:shadow-md">
                  <CardBody className="flex items-center justify-between">
                    <p className="font-medium text-ink">{course.name}</p>
                    <Badge tone="green">Completed</Badge>
                  </CardBody>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {active.length === 0 && available.length === 0 && completed.length === 0 && (
        <p className="text-ink-soft">No training assigned yet — check back soon.</p>
      )}
    </Container>
  );
}
