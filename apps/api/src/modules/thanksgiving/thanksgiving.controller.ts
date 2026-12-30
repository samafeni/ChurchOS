import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { PrismaService } from '../../database/prisma.service';
import { BookingInput, ThanksgivingService } from './thanksgiving.service';

@ApiTags('Family thanksgiving')
@Controller('thanksgiving')
export class ThanksgivingController {
  constructor(
    private readonly t: ThanksgivingService,
    private readonly prisma: PrismaService,
  ) {}

  // Members: their family's booking and the Sundays to choose from.
  @Get('mine')
  mine(@CurrentPerson() p: JwtPayload) {
    return this.t.mine(p.sub);
  }

  @Post('mine')
  async bookMine(@CurrentPerson() p: JwtPayload, @Body() body: BookingInput) {
    const me = await this.prisma.person.findUnique({ where: { id: p.sub }, select: { firstName: true, lastName: true, phone: true, email: true } });
    return this.t.book({ ...body, familyName: body.familyName || me?.lastName || '', contactName: `${me?.firstName ?? ''} ${me?.lastName ?? ''}`.trim(), phone: me?.phone, email: me?.email, personId: p.sub }, 'PORTAL');
  }

  // Staff: the full list, add by hand, move or remove.
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get()
  list() {
    return this.t.list();
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post()
  add(@CurrentPerson() p: JwtPayload, @Body() body: BookingInput) {
    return this.t.book(body, 'STAFF', p.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Patch(':id')
  move(@Param('id') id: string, @Body() body: { sunday?: string; reason?: string; note?: string | null }) {
    return this.t.move(id, String(body?.sunday ?? ''), { reason: body?.reason, note: body?.note });
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Delete(':id')
  cancel(@Param('id') id: string) {
    return this.t.cancel(id);
  }
}
