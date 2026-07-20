'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Container, Card, Button, Badge, Spinner, EmptyState } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';

interface AdminCourse {
  id: string;
  name: string;
  description: string | null;
  isPublished: boolean;
  requiresInvitation: boolean;
  lessons: { id: string }[];
  _count: { enrollments: number };
}

export default function AdminTrainingPage() {
  const { portalFetch } = usePortalApi();
  const [courses, setCourses] = useState<AdminCourse[] | null>(null);

  useEffect(() => {
    portalFetch<AdminCourse[]>('/training/courses').then(setCourses);
  }, [portalFetch]);

  return (
    <Container className="flex flex-col gap-6 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-semibold text-ink">Training</h1>
        <Link href="/admin/training/new">
          <Button>Add Course</Button>
        </Link>
      </div>

      {!courses ? (
        <div className="flex justify-center py-16">
          <Spinner label="Loading courses" />
        </div>
      ) : courses.length === 0 ? (
        <EmptyState title="No courses yet" description="Add a course to start building out the curriculum." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <Link key={course.id} href={`/admin/training/${course.id}`}>
              <Card className="flex flex-col gap-3 p-4 hover:border-navy-200">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display font-semibold text-ink">{course.name}</p>
                  <Badge tone={course.isPublished ? 'green' : 'neutral'}>{course.isPublished ? 'Published' : 'Draft'}</Badge>
                </div>
                {course.requiresInvitation && <Badge tone="gold">Invitation only</Badge>}
                <p className="text-sm text-ink-soft">
                  {course.lessons.length} lesson{course.lessons.length === 1 ? '' : 's'} · {course._count.enrollments} enrolled
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </Container>
  );
}
