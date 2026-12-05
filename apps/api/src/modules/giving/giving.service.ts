import { Injectable } from '@nestjs/common';
import { DonationSource } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ParishesService } from '../parishes/parishes.service';
import { CreateGiftAidDeclarationDto } from './dto/create-gift-aid-declaration.dto';
import { CreateDonationDto, CreateSpecialProjectDto } from './dto/admin-giving.dto';

@Injectable()
export class GivingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly parishes: ParishesService,
  ) {}

  async createGiftAidDeclaration(dto: CreateGiftAidDeclarationDto) {
    const person = dto.email ? await this.prisma.person.findUnique({ where: { email: dto.email } }) : null;

    const declaration = await this.prisma.giftAidDeclaration.create({
      data: {
        personId: person?.id,
        email: dto.email,
        isUkTaxpayer: dto.isUkTaxpayer,
        homeAddress: dto.homeAddress,
        postcode: dto.postcode,
      },
    });

    if (person && dto.isUkTaxpayer) {
      await this.prisma.person.update({ where: { id: person.id }, data: { giftAidEligible: true } });
    }

    return declaration;
  }

  // SpecialProject.currentAmount isn't a stored column — it's the sum of
  // its linked donations, computed here so the API matches the documented
  // SpecialProject schema.
  private async withCurrentAmount<T extends { id: string }>(projects: T[]) {
    const totals = await this.prisma.donation.groupBy({
      by: ['specialProjectId'],
      where: { specialProjectId: { in: projects.map((p) => p.id) } },
      _sum: { amount: true },
    });
    const totalsById = new Map(totals.map((t) => [t.specialProjectId, Number(t._sum.amount ?? 0)]));
    return projects.map((p) => ({ ...p, currentAmount: totalsById.get(p.id) ?? 0 }));
  }

  async findSpecialProjectsPublic() {
    const projects = await this.prisma.specialProject.findMany({
      where: { isClosed: false },
      orderBy: { endDate: 'asc' },
    });
    return this.withCurrentAmount(projects);
  }

  async createSpecialProject(dto: CreateSpecialProjectDto) {
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.specialProject.create({
      data: {
        parishId,
        name: dto.name,
        description: dto.description,
        targetAmount: dto.targetAmount,
        endDate: new Date(dto.endDate),
      },
    });
  }

  async findAllDonationsAdmin() {
    return this.prisma.donation.findMany({
      orderBy: [{ giftDate: 'desc' }, { createdAt: 'desc' }],
      take: 500,
      include: {
        person: { select: { id: true, firstName: true, lastName: true, email: true } },
        specialProject: { select: { id: true, name: true } },
      },
    });
  }

  // Manual bank-transfer entry (§11.11) — Xero/Stewardship reconciliation
  // is automatic elsewhere; this is for the transfers a human has to key in.
  async createDonation(dto: CreateDonationDto) {
    const parishId = await this.parishes.getActiveParishId();
    return this.prisma.donation.create({
      data: {
        parishId,
        personId: dto.personId,
        category: dto.category,
        amount: dto.amount,
        source: dto.source ?? DonationSource.MANUAL_BANK_TRANSFER,
        specialProjectId: dto.specialProjectId,
        // Keyed in by Finance, so already checked.
        confirmedAt: new Date(),
        giftDate: new Date(),
      },
    });
  }

  // "Full giving history, tithe card, Gift Aid status, annual statements
  // download" (§10.8) — the PDF statement generator itself isn't built
  // (needs a PDF library decision beyond this bundle's scope); this covers
  // the history + Gift Aid status half, which is the data that matters most.
  async findMyDonations(personId: string) {
    return this.prisma.donation.findMany({
      where: { personId },
      orderBy: { createdAt: 'desc' },
      include: { specialProject: true },
    });
  }

  async findMyGiftAidStatus(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    const declarations = await this.prisma.giftAidDeclaration.findMany({
      where: { personId },
      orderBy: { declaredAt: 'desc' },
    });
    return { giftAidEligible: person.giftAidEligible, declarations };
  }
}
