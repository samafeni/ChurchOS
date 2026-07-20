import { Injectable, NotFoundException } from '@nestjs/common';
import { CertificateDesign, CertificateStatus, CertificateType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { IssueCertificateDto } from './dto/certificates.dto';

@Injectable()
export class CertificatesService {
  constructor(private readonly prisma: PrismaService) {}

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
    return this.prisma.certificate.findMany({
      where: { personId, status: { in: [CertificateStatus.APPROVED, CertificateStatus.SENT] } },
      orderBy: { createdAt: 'desc' },
    });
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

    return this.prisma.certificate.update({
      where: { id },
      data: {
        status: CertificateStatus.SENT,
        approvedByPersonId,
        approvedAt: new Date(),
        sentAt: new Date(),
      },
    });
  }

  async revoke(id: string, reason: string) {
    return this.prisma.certificate.update({
      where: { id },
      data: { status: CertificateStatus.REVOKED, revokedAt: new Date(), revocationReason: reason },
    });
  }
}
