import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { NotFoundException, BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { PrismaService } from '../../database/prisma.service';
import { BookingInput, ThanksgivingService } from './thanksgiving.service';

const STAFF: string[] = ['ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN'];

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

  /** A shareable invitation (link + WhatsApp message) for my family's thanksgiving. */
  @Post('mine/invite')
  invite(@CurrentPerson() p: JwtPayload, @Body() body: { bookingId?: string }) {
    return this.t.invite(p.sub, p.roles.some((r) => STAFF.includes(r)), body?.bookingId);
  }

  /** The public invitation page. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('invite/:code')
  async publicInvite(@Param('code') code: string) {
    const r = await this.t.publicInvite(code);
    if (!r) throw new NotFoundException('This invitation is no longer available.');
    return r;
  }

  /** Registered families by name, for the staff picker (names only). */
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get('families')
  families(@Query('q') q?: string) {
    return this.t.families(q ?? '');
  }

  // Members book for their own registered household only (so nobody can move
  // another family's Sunday); staff may book for any family.
  @Post('mine')
  async bookMine(@CurrentPerson() p: JwtPayload, @Body() body: BookingInput) {
    const me = await this.prisma.person.findUnique({ where: { id: p.sub }, select: { firstName: true, lastName: true, phone: true, email: true } });
    const staff = p.roles.some((r) => STAFF.includes(r));
    const own = (await this.t.familyOf(p.sub))?.id;
    const familyId = staff ? body.familyId || own : own;
    if (!familyId) throw new BadRequestException('Please set up your household on your profile first, then book your family\'s Sunday.');
    if (!staff && body.familyId && body.familyId !== own) throw new BadRequestException('You can book for your own household. To book for another family, ask them to book, or tell the pastors.');
    // Staff booking for another family: it's their booking, not the staff member's,
    // so no staff contact details (the household is reached through its own records).
    if (staff && familyId !== own) return this.t.book({ ...body, familyId, familyName: '', contactName: null, phone: null, email: null, personId: null }, 'STAFF', p.sub);
    return this.t.book({ ...body, familyId, familyName: '', contactName: `${me?.firstName ?? ''} ${me?.lastName ?? ''}`.trim(), phone: me?.phone, email: me?.email, personId: p.sub }, 'PORTAL');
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
