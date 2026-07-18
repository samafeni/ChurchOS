import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class TrainingService {
  constructor(private readonly prisma: PrismaService) {}

  // "Training NEVER appears on portal until (1) signed up, (2) admin
  // assigns, (3) HOD assigns" (§7.1). In practice that means: open-enrol
  // courses (no invitation, not ministry-team-scoped) are visible so a
  // member CAN sign themselves up, and everything else only shows up once
  // an Enrollment already exists for this person.
  async findVisibleForPerson(personId: string) {
    return this.prisma.trainingCourse.findMany({
      where: {
        isPublished: true,
        OR: [{ requiresInvitation: false, ministryTeamId: null }, { enrollments: { some: { personId } } }],
      },
      include: {
        lessons: { orderBy: { order: 'asc' } },
        enrollments: { where: { personId }, include: { lessonProgress: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findByIdForPerson(courseId: string, personId: string) {
    const course = await this.prisma.trainingCourse.findUnique({
      where: { id: courseId },
      include: {
        lessons: { orderBy: { order: 'asc' } },
        enrollments: { where: { personId }, include: { lessonProgress: true } },
      },
    });
    if (!course || !course.isPublished) throw new NotFoundException('Course not found');

    const isOpenEnrol = !course.requiresInvitation && !course.ministryTeamId;
    const isEnrolled = course.enrollments.length > 0;
    if (!isOpenEnrol && !isEnrolled) throw new NotFoundException('Course not found');

    return course;
  }

  // Self-enroll only — admin/HOD-assigned enrollment (for invitation-only
  // or ministry-team-scoped courses) is a Phase 11 admin-portal action, not
  // this path.
  async enrollSelf(courseId: string, personId: string) {
    const course = await this.prisma.trainingCourse.findUnique({ where: { id: courseId } });
    if (!course || !course.isPublished) throw new NotFoundException('Course not found');

    if (course.requiresInvitation) {
      throw new ForbiddenException('This course is by invitation only');
    }

    if (course.prerequisiteCourseId) {
      const prerequisiteDone = await this.prisma.enrollment.findFirst({
        where: { personId, courseId: course.prerequisiteCourseId, completedAt: { not: null } },
      });
      if (!prerequisiteDone) {
        throw new BadRequestException('Complete the prerequisite course first');
      }
    }

    const existing = await this.prisma.enrollment.findUnique({
      where: { personId_courseId: { personId, courseId } },
    });
    if (existing) return existing;

    return this.prisma.enrollment.create({ data: { personId, courseId } });
  }

  async findMyEnrollments(personId: string) {
    return this.prisma.enrollment.findMany({
      where: { personId },
      include: { course: { include: { lessons: true } }, lessonProgress: true },
      orderBy: { enrolledAt: 'desc' },
    });
  }

  async completeLesson(lessonId: string, personId: string) {
    const lesson = await this.prisma.lesson.findUniqueOrThrow({ where: { id: lessonId } });
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { personId_courseId: { personId, courseId: lesson.courseId } },
    });
    if (!enrollment) throw new ForbiddenException('Not enrolled in this course');

    await this.prisma.lessonProgress.upsert({
      where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId } },
      update: { completedAt: new Date() },
      create: { enrollmentId: enrollment.id, lessonId, completedAt: new Date() },
    });

    await this.prisma.enrollment.update({ where: { id: enrollment.id }, data: { lastActivityAt: new Date() } });

    const [totalLessons, completedLessons] = await Promise.all([
      this.prisma.lesson.count({ where: { courseId: lesson.courseId } }),
      this.prisma.lessonProgress.count({ where: { enrollmentId: enrollment.id, completedAt: { not: null } } }),
    ]);

    // Certificate issuance on completion is the Certificates module's job
    // (approval-queue pattern, ADR-010) — Phase 11, not here.
    if (completedLessons >= totalLessons && !enrollment.completedAt) {
      await this.prisma.enrollment.update({ where: { id: enrollment.id }, data: { completedAt: new Date() } });
    }

    return { totalLessons, completedLessons };
  }

  async saveResumePosition(lessonId: string, personId: string, resumeSeconds: number) {
    const lesson = await this.prisma.lesson.findUniqueOrThrow({ where: { id: lessonId } });
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { personId_courseId: { personId, courseId: lesson.courseId } },
    });
    if (!enrollment) throw new ForbiddenException('Not enrolled in this course');

    return this.prisma.lessonProgress.upsert({
      where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId } },
      update: { resumeSeconds },
      create: { enrollmentId: enrollment.id, lessonId, resumeSeconds },
    });
  }
}
