import { Injectable } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PersonStatus, LifecycleStage } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { ImNewDto } from './dto/im-new.dto';
import { MemberFormDto } from './dto/member-form.dto';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';

@Injectable()
export class PeopleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
  ) {}

  private async generateReferralCode(): Promise<string> {
    // Collision odds are astronomically low, but a retry loop costs nothing
    // and turns "astronomically low" into "impossible" for a unique column.
    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = randomBytes(4).toString('hex').toUpperCase();
      const code = `RCCG-CPC-REF-${suffix}`;
      const existing = await this.prisma.person.findUnique({ where: { referralCode: code } });
      if (!existing) return code;
    }
    throw new Error('Could not generate a unique referral code — this should never happen');
  }

  // The two-entry-form journey (spec §4.2): online visitors and in-church
  // QR scans hit the same endpoint with a different field mix. Resubmitting
  // the same email just returns the existing visitor record rather than
  // erroring or duplicating — the stricter "who is this" dedup admin.create()
  // needs (§11.3) is a separate concern for Phase 11.
  async createVisitor(dto: ImNewDto) {
    const existing = await this.prisma.person.findUnique({ where: { email: dto.email } });
    if (existing) return existing;

    const parishId = await this.parishes.getActiveParishId();
    const referralCode = await this.generateReferralCode();

    let referredByPersonId: string | undefined;
    if (dto.referralCode) {
      const referrer = await this.prisma.person.findUnique({ where: { referralCode: dto.referralCode } });
      referredByPersonId = referrer?.id;
    }

    return this.prisma.person.create({
      data: {
        parishId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        phone: dto.phone,
        gender: dto.gender,
        status: PersonStatus.VISITOR,
        lifecycleStage: LifecycleStage.VISITOR,
        referralCode,
        referredByPersonId,
        intakeNotes: {
          howHeard: dto.howHeard ?? null,
          isLocalToCarlisle: dto.isLocalToCarlisle ?? null,
          visitContext: dto.visitContext ?? null,
        },
      },
    });
  }

  // Member-form completion (spec §4.3) — the step that actually promotes a
  // visitor to Member and assigns their member number. Certificate issuance
  // and admin approval queue come with the Certificates module (Phase 11);
  // this just does the profile + status transition half.
  async completeMemberForm(dto: MemberFormDto) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: dto.personId } });
    const parishId = person.parishId;

    const sequence = await this.prisma.numberSequence.update({
      where: { parishId_type: { parishId, type: 'MEMBER' } },
      data: { nextValue: { increment: 1 } },
    });
    const assignedNumber = sequence.nextValue - 1;
    const memberNumber = `RCCG-CPC-${String(assignedNumber).padStart(4, '0')}`;

    return this.prisma.person.update({
      where: { id: dto.personId },
      data: {
        memberNumber,
        status: PersonStatus.MEMBER,
        lifecycleStage: LifecycleStage.MEMBER,
        dateOfBirth: new Date(dto.dateOfBirth),
        gender: dto.gender,
        nationality: dto.nationality,
        occupation: dto.occupation,
        address: dto.address,
        weddingAnniversary: dto.weddingAnniversary ? new Date(dto.weddingAnniversary) : undefined,
        maritalStatus: dto.maritalStatus,
        previousChurchName: dto.previousChurchName,
        previousPastorName: dto.previousPastorName,
        previousPastorEmail: dto.previousPastorEmail,
        previousWorkerStatus: dto.previousWorkerStatus ?? false,
        isBaptised: dto.isBaptised ?? false,
      },
    });
  }

  private omitSensitive<T extends { passwordHash?: unknown; twoFactorSecret?: unknown }>(person: T) {
    const { passwordHash: _p, twoFactorSecret: _t, ...safe } = person;
    return safe;
  }

  async findMe(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    return this.omitSensitive(person);
  }

  // Free-edit fields only (§10.3) — firstName/lastName/email/dateOfBirth
  // require admin approval and simply aren't part of this DTO, so there's
  // nothing to silently ignore. A real approval-QUEUE for those (the member
  // requests a change, an admin reviews it) reuses the ApprovalQueue
  // pattern from ADR-010 and belongs with the rest of that admin tooling in
  // Phase 11 — until then, those changes go through Contact instead.
  async updateMe(personId: string, dto: UpdateMyProfileDto) {
    const person = await this.prisma.person.update({
      where: { id: personId },
      data: {
        phone: dto.phone,
        alternativePhone: dto.alternativePhone,
        address: dto.address,
        occupation: dto.occupation,
        photoUrl: dto.photoUrl,
        inChurchDirectory: dto.inChurchDirectory,
        emergencyContact: dto.emergencyContact,
      },
    });
    return this.omitSensitive(person);
  }
}
