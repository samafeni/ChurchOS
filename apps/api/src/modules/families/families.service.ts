import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { isSuperAdmin } from '../../common/super-admin';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { FamilyRegistrationService } from './family-registration.service';
import { CreateFamilyChildDto, CreateFamilyDto, UpdateFamilyChildDto, UpdateFamilyDto } from './dto/families.dto';

const FAMILY_INCLUDE = {
  members: {
    select: {
      id: true,
      memberNumber: true,
      familyRole: true,
      firstName: true,
      lastName: true,
      email: true,
      status: true,
      pastoralStatus: true,
      photoUrl: true,
      gender: true,
      maritalStatus: true,
    },
  },
  children: true,
} as const;

@Injectable()
export class FamiliesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
    private readonly registration: FamilyRegistrationService,
  ) {}

  // The admin list loads every household (search happens on the page), so
  // older households such as the pastors' are never cut off.
  async findAll(page = 1, limit = 25) {
    const take = Math.min(limit, 1000);
    return this.prisma.family.findMany({
      skip: (page - 1) * take,
      take,
      orderBy: { createdAt: 'desc' },
      include: FAMILY_INCLUDE,
    });
  }

  private async getOrThrow(id: string) {
    const family = await this.prisma.family.findUnique({ where: { id }, include: FAMILY_INCLUDE });
    if (!family) throw new NotFoundException('Family not found');
    return family;
  }

  async findById(id: string) {
    const family = await this.getOrThrow(id);
    return { ...family, gaps: await this.registration.householdGaps(id) };
  }

  async create(dto: CreateFamilyDto) {
    const parishId = await this.parishes.getActiveParishId();
    const family = await this.prisma.family.create({
      data: { parishId, householdName: dto.householdName, primaryContactId: dto.primaryContactId },
    });
    return this.getOrThrow(family.id);
  }

  async update(id: string, dto: UpdateFamilyDto) {
    await this.getOrThrow(id);
    await this.prisma.family.update({ where: { id }, data: dto });
    // A corrected household size may complete the household.
    if (dto.expectedSize !== undefined) await this.registration.issueGiftIfComplete(id);
    return this.getOrThrow(id);
  }

  async addChild(familyId: string, dto: CreateFamilyChildDto) {
    await this.getOrThrow(familyId);
    return this.prisma.familyChild.create({
      data: {
        familyId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        dateOfBirth: new Date(dto.dateOfBirth),
        gender: dto.gender,
        maritalStatus: dto.maritalStatus,
        email: dto.email,
        phone: dto.phone,
      },
    });
  }

  private async getChildOrThrow(familyId: string, childId: string) {
    const child = await this.prisma.familyChild.findUnique({ where: { id: childId } });
    if (!child || child.familyId !== familyId) throw new NotFoundException('Family child not found');
    return child;
  }

  async updateChild(familyId: string, childId: string, dto: UpdateFamilyChildDto, actorId?: string) {
    const before = await this.getChildOrThrow(familyId, childId);
    const changes = (dto.gender !== undefined && dto.gender !== before.gender) || (dto.maritalStatus !== undefined && dto.maritalStatus !== before.maritalStatus);
    if (changes && !(await isSuperAdmin(this.prisma, actorId))) throw new ForbiddenException('Only a Super Admin can change gender or marital status.');
    return this.prisma.familyChild.update({
      where: { id: childId },
      data: { ...dto, dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined },
    });
  }

  async removeChild(familyId: string, childId: string) {
    await this.getChildOrThrow(familyId, childId);
    await this.prisma.familyChild.delete({ where: { id: childId } });
  }

  // Office: make someone in the household its head (one head at a time).
  async setHead(id: string, personId: string, actorPersonId: string) {
    await this.getOrThrow(id);
    await this.registration.transferHead(id, personId, actorPersonId);
    return this.getOrThrow(id);
  }

  // Admins only: remove a household (e.g. a test or duplicate one).
  // Adults stay as people, with their member numbers, just no longer in a
  // household; children and pending invites in it are removed. A household
  // that has redeemed its welcome gift is kept as the record of that gift.
  async remove(id: string, actorPersonId: string) {
    const family = await this.getOrThrow(id);
    if (family.giftCollectedAt) {
      throw new BadRequestException('This household has redeemed its welcome gift, so it is kept as the record of that gift.');
    }
    await this.prisma.$transaction([
      this.prisma.person.updateMany({ where: { familyId: id }, data: { familyId: null, familyRole: null } }),
      this.prisma.familyChild.deleteMany({ where: { familyId: id } }),
      this.prisma.householdInvite.deleteMany({ where: { familyId: id } }),
      this.prisma.family.delete({ where: { id } }),
      this.prisma.auditLog.create({
        data: {
          parishId: family.parishId,
          action: 'family.deleted',
          entityType: 'Family',
          entityId: id,
          afterJson: { householdName: family.householdName, members: family.members.map((m) => m.id), children: family.children.length },
          actorPersonId,
        },
      }),
    ]);
    return { deleted: true };
  }
}
