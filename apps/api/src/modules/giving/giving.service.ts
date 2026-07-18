import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateGiftAidDeclarationDto } from './dto/create-gift-aid-declaration.dto';

@Injectable()
export class GivingService {
  constructor(private readonly prisma: PrismaService) {}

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

  async findSpecialProjectsPublic() {
    return this.prisma.specialProject.findMany({
      where: { isClosed: false },
      orderBy: { endDate: 'asc' },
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
