import { Injectable, NotFoundException } from '@nestjs/common';
import { CertificateDesign, CertificateStatus, CertificateType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '@prisma/client';
import { IssueCertificateDto } from './dto/certificates.dto';

const CERT_NAMES: Record<string, string> = {
  BAPTISM: 'Baptism',
  FOUNDATION_CLASS: 'Foundation Class',
  WORKERS_IN_TRAINING: 'Workers in Training',
  MINISTERS_IN_TRAINING: 'Ministers in Training',
  SCHOOL_OF_PRAYER: 'School of Prayer',
  RAPHA_NATIONS_HEALING: 'Rapha Nations Healing',
  MINISTRY_TEAM_TRAINING: 'Ministry Team Training',
  MEMBERSHIP_WELCOME: 'Membership',
};

@Injectable()
export class CertificatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // "Course completed → auto-generated → HELD in queue" (§9.2). Called by
  // TrainingService.completeLesson once every lesson in a course is done —
  // never auto-sent, always lands here first (ADR-010's approval-queue
  // pattern, shared with Testimonies/Communications).
  async issueForCourseCompletion(personId: string, type: CertificateType, design: CertificateDesign) {
    const existing = await this.prisma.certificate.findFirst({ where: { personId, type, status: { not: CertificateStatus.REVOKED } } });
    if (existing) return existing;
    return this.prisma.certificate.create({ data: { personId, type, design, status: CertificateStatus.PENDING } });
  }

  async findQueue(status?: CertificateStatus) {
    return this.prisma.certificate.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      include: { person: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
  }

  async findMine(personId: string) {
    const certs = await this.prisma.certificate.findMany({
      where: { personId, status: { in: [CertificateStatus.APPROVED, CertificateStatus.SENT] } },
      orderBy: { createdAt: 'desc' },
    });
    return certs.map((c) => ({ ...c, title: CERT_NAMES[c.type] ?? c.type }));
  }

  // One of the member's own approved certificates, with what the printed
  // certificate needs (their name and who approved it).
  async findMineById(id: string, personId: string) {
    const cert = await this.prisma.certificate.findFirst({
      where: { id, personId, status: { in: [CertificateStatus.APPROVED, CertificateStatus.SENT] } },
      include: { person: { select: { firstName: true, lastName: true, memberNumber: true } } },
    });
    if (!cert) throw new NotFoundException('Certificate not found');
    return { ...cert, title: CERT_NAMES[cert.type] ?? cert.type };
  }

  async issueManual(dto: IssueCertificateDto) {
    return this.prisma.certificate.create({
      data: {
        personId: dto.personId,
        type: dto.type,
        design: dto.design,
        status: CertificateStatus.PENDING,
      },
    });
  }

  // "Preview → [Approve + Send] → Email + SMS + Portal" (§9.2) — the actual
  // send is Phase 13 (n8n); this is the approval half, which is the part
  // that actually gates whether a member ever sees it.
  async approve(id: string, approvedByPersonId: string) {
    const certificate = await this.prisma.certificate.findUnique({ where: { id } });
    if (!certificate) throw new NotFoundException('Certificate not found');

    const updated = await this.prisma.certificate.update({
      where: { id },
      data: {
        status: CertificateStatus.SENT,
        approvedByPersonId,
        approvedAt: new Date(),
        sentAt: new Date(),
      },
      include: { person: { select: { id: true, email: true, firstName: true } } },
    });
    const name = CERT_NAMES[updated.type] ?? 'certificate';
    this.notifications.deliver([updated.person], {
      type: NotificationType.TRAINING,
      subject: `Your ${name} certificate`,
      body: `Congratulations! Your ${name} certificate has been approved. View and download it here: ${this.notifications.portalUrl}/certificates/${updated.id}`,
      templateKey: 'certificate.sent',
      respectPreferences: false,
    });
    const { person: _p, ...result } = updated;
    return result;
  }

  async revoke(id: string, reason: string) {
    return this.prisma.certificate.update({
      where: { id },
      data: { status: CertificateStatus.REVOKED, revokedAt: new Date(), revocationReason: reason },
    });
  }
}
