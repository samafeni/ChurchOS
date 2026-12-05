import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { CertificatesService } from '../certificates/certificates.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '@prisma/client';
import { CreateCourseDto, UpdateCourseDto, CreateLessonDto } from './dto/admin-training.dto';

@Injectable()
export class TrainingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly certificates: CertificatesService,
    private readonly notifications: NotificationsService,
  ) {}

  // Invitation-only courses: an admin picks who may take the course. Each
  // person is enrolled (so it appears in their portal) and told by email
  // and in the portal. People already on the course are skipped.
  async invite(courseId: string, personIds: string[], actorPersonId: string) {
    const course = await this.prisma.trainingCourse.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');
    const already = await this.prisma.enrollment.findMany({ where: { courseId, personId: { in: personIds } }, select: { personId: true } });
    const skip = new Set(already.map((e) => e.personId));
    const people = await this.prisma.person.findMany({
      where: { id: { in: personIds.filter((id) => !skip.has(id)) } },
      select: { id: true, firstName: true, email: true, notificationPreferences: true, parishId: true },
    });
    if (people.length) {
      await this.prisma.enrollment.createMany({ data: people.map((p) => ({ personId: p.id, courseId })), skipDuplicates: true });
      await this.prisma.auditLog.create({
        data: { parishId: course.parishId, actorPersonId, action: 'training.invited', entityType: 'TrainingCourse', entityId: courseId, afterJson: { personIds: people.map((p) => p.id) } },
      });
      this.notifications.deliver(people, {
        type: NotificationType.TRAINING,
        subject: `You're invited: ${course.name}`,
        body: `You have been invited to take ${course.name}. It is now waiting for you in your member portal under Training:\n${this.notifications.link('/portal/training')}`,
        templateKey: 'training.invited',
        respectPreferences: false,
      });
    }
    return { invited: people.length, alreadyOnCourse: skip.size };
  }

  async listEnrolled(courseId: string) {
    const rows = await this.prisma.enrollment.findMany({
      where: { courseId },
      orderBy: { enrolledAt: 'desc' },
      include: { person: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
    return rows.map((r) => ({ ...r.person, enrolledAt: r.enrolledAt, completedAt: r.completedAt }));
  }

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

    if (completedLessons >= totalLessons && !enrollment.completedAt) {
      await this.prisma.enrollment.update({ where: { id: enrollment.id }, data: { completedAt: new Date() } });
      const course = await this.prisma.trainingCourse.findUniqueOrThrow({ where: { id: lesson.courseId } });
      await this.certificates.issueForCourseCompletion(personId, course.certificateType, course.certificateDesign);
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

  // §11.6 course builder: Details → Lessons → Settings → Publish.
  async findAllAdmin() {
    return this.prisma.trainingCourse.findMany({
      include: { lessons: { orderBy: { order: 'asc' } }, _count: { select: { enrollments: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createCourse(dto: CreateCourseDto) {
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.trainingCourse.create({
      data: {
        parishId,
        name: dto.name,
        description: dto.description,
        certificateType: dto.certificateType,
        certificateDesign: dto.certificateDesign,
        requiresInvitation: dto.requiresInvitation ?? false,
        prerequisiteCourseId: dto.prerequisiteCourseId,
        ministryTeamId: dto.ministryTeamId,
        isPublished: false,
      },
    });
  }

  async updateCourse(id: string, dto: UpdateCourseDto) {
    return this.prisma.trainingCourse.update({ where: { id }, data: dto });
  }

  async addLesson(courseId: string, dto: CreateLessonDto) {
    const lastLesson = await this.prisma.lesson.findFirst({ where: { courseId }, orderBy: { order: 'desc' } });
    return this.prisma.lesson.create({
      data: { courseId, order: (lastLesson?.order ?? 0) + 1, ...dto },
    });
  }

  // "Abandoned tracker: 14+ days → [Send Nudge] [Alert Pastor]" (§11.6) —
  // the nudge/alert dispatch itself is Phase 13; this surfaces who qualifies.
  async findAbandoned(courseId: string) {
    const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    return this.prisma.enrollment.findMany({
      where: { courseId, completedAt: null, lastActivityAt: { lt: fourteenDaysAgo } },
      include: { person: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
  }
}
