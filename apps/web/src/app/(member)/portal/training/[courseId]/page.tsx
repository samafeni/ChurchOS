'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { Container, Card, CardBody, Button, Spinner } from '@/components/ui';
import { usePortalApi } from '@/hooks/usePortalApi';
import { cn } from '@/lib/utils';

interface Lesson {
  id: string;
  order: number;
  title: string;
  bunnyVideoId: string | null;
  articleContent: string | null;
  reflectionQuestion: string | null;
}

interface CourseDetail {
  id: string;
  name: string;
  lessons: Lesson[];
  enrollments: { lessonProgress: { lessonId: string; completedAt: string | null }[] }[];
}

const BUNNY_LIBRARY_ID = process.env.NEXT_PUBLIC_BUNNY_LIBRARY_ID;

export default function CourseDetailPage({ params }: { params: { courseId: string } }) {
  const { portalFetch } = usePortalApi();
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);

  async function reload() {
    const data = await portalFetch<CourseDetail>(`/training/courses/${params.courseId}`);
    setCourse(data);
    if (!activeLessonId) {
      const progress = data.enrollments[0]?.lessonProgress ?? [];
      const firstIncomplete = data.lessons.find((l) => !progress.find((p) => p.lessonId === l.id)?.completedAt);
      setActiveLessonId((firstIncomplete ?? data.lessons[0])?.id ?? null);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.courseId]);

  if (!course) {
    return (
      <Container className="flex justify-center py-24">
        <Spinner label="Loading course" />
      </Container>
    );
  }

  const progress = course.enrollments[0]?.lessonProgress ?? [];
  const activeLesson = course.lessons.find((l) => l.id === activeLessonId) ?? course.lessons[0];
  const isActiveLessonComplete = !!progress.find((p) => p.lessonId === activeLesson?.id)?.completedAt;

  async function markComplete() {
    if (!activeLesson) return;
    setIsCompleting(true);
    try {
      await portalFetch(`/training/lessons/${activeLesson.id}/complete`, { method: 'POST' });
      await reload();
    } finally {
      setIsCompleting(false);
    }
  }

  return (
    <Container className="py-8">
      <h1 className="font-display text-2xl font-semibold text-ink">{course.name}</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav className="flex flex-col gap-1" aria-label="Lessons">
          {course.lessons.map((lesson) => {
            const done = !!progress.find((p) => p.lessonId === lesson.id)?.completedAt;
            return (
              <button
                key={lesson.id}
                onClick={() => setActiveLessonId(lesson.id)}
                className={cn(
                  'flex items-center gap-2 rounded-md px-3 py-2 text-left text-sm',
                  lesson.id === activeLesson?.id ? 'bg-navy-50 text-navy' : 'text-ink-soft hover:bg-navy-50',
                )}
              >
                {done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" /> : <Circle className="h-4 w-4 shrink-0" />}
                {lesson.title}
              </button>
            );
          })}
        </nav>

        {activeLesson && (
          <Card>
            <CardBody className="flex flex-col gap-4">
              {activeLesson.bunnyVideoId && (
                <div className="aspect-video overflow-hidden rounded-md bg-ink">
                  <iframe
                    className="h-full w-full"
                    src={`https://iframe.mediadelivery.net/embed/${BUNNY_LIBRARY_ID}/${activeLesson.bunnyVideoId}`}
                    title={activeLesson.title}
                    allow="accelerometer; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}
              <p className="font-display text-lg font-semibold text-ink">{activeLesson.title}</p>
              {activeLesson.articleContent && <p className="whitespace-pre-line text-ink-soft">{activeLesson.articleContent}</p>}
              {activeLesson.reflectionQuestion && (
                <div className="rounded-md bg-navy-50 p-4">
                  <p className="text-sm font-medium text-navy-700">Reflect</p>
                  <p className="mt-1 text-sm text-ink-soft">{activeLesson.reflectionQuestion}</p>
                </div>
              )}
              <Button intent={isActiveLessonComplete ? 'secondary' : 'primary'} disabled={isCompleting || isActiveLessonComplete} onClick={markComplete} className="self-start">
                {isActiveLessonComplete ? 'Completed' : isCompleting ? 'Saving…' : 'Mark Complete'}
              </Button>
            </CardBody>
          </Card>
        )}
      </div>
    </Container>
  );
}
