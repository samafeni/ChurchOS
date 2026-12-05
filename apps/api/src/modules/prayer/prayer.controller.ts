import { Throttle } from '@nestjs/throttler';
import { Controller, Get, Param, Patch, Post, Body, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrayerStatus } from '@prisma/client';
import { PrayerService } from './prayer.service';
import { CreatePrayerRequestDto, PrayerUpdateDto } from './dto/create-prayer-request.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Prayer')
@Controller('prayer')
export class PrayerController {
  constructor(private readonly prayerService: PrayerService) {}

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get('requests')
  async queue(@Query('status') status?: PrayerStatus) {
    return this.prayerService.findQueue(status);
  }

  // Public for guests; attaches personId automatically when called from
  // the portal with a valid session (see JwtAuthGuard's optional-auth
  // behavior for @Public() routes) so "My Requests" can find it again.
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('requests')
  async create(@Body() dto: CreatePrayerRequestDto, @CurrentPerson() person: JwtPayload | undefined) {
    return this.prayerService.create(dto, person?.sub);
  }

  @Get('requests/me')
  async mine(@CurrentPerson() person: JwtPayload) {
    return this.prayerService.findMine(person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Patch('requests/:id')
  async updateStatus(@Param('id') id: string, @Body('status') status: PrayerStatus) {
    return this.prayerService.updateStatus(id, status);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('requests/:id/share-to-team')
  async shareToTeam(@Param('id') id: string) {
    return this.prayerService.shareToTeam(id);
  }

  // Answering a check-in from the portal.
  @Post('requests/:id/update')
  async updateMine(@Param('id') id: string, @Body() dto: PrayerUpdateDto, @CurrentPerson() person: JwtPayload) {
    return this.prayerService.updateMine(id, person.sub, dto);
  }

  // Answering a check-in from the email link (guests have no account).
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('updates/:token')
  async byToken(@Param('token') token: string) {
    return this.prayerService.findByToken(token);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('updates/:token')
  async updateByToken(@Param('token') token: string, @Body() dto: PrayerUpdateDto) {
    return this.prayerService.updateByToken(token, dto);
  }

  @Post('requests/:id/still-standing')
  async stillStanding(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.prayerService.markStillStanding(id, person.sub);
  }
}
