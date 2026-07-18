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
}
