import { Controller, Get, Param, Post, Body } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrayerService } from './prayer.service';
import { CreatePrayerRequestDto } from './dto/create-prayer-request.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Prayer')
@Controller('prayer')
export class PrayerController {
  constructor(private readonly prayerService: PrayerService) {}

  // Public for guests; attaches personId automatically when called from
  // the portal with a valid session (see JwtAuthGuard's optional-auth
  // behavior for @Public() routes) so "My Requests" can find it again.
  @Public()
  @Post('requests')
  async create(@Body() dto: CreatePrayerRequestDto, @CurrentPerson() person: JwtPayload | undefined) {
    return this.prayerService.create(dto, person?.sub);
  }

  @Get('requests/me')
  async mine(@CurrentPerson() person: JwtPayload) {
    return this.prayerService.findMine(person.sub);
  }

  @Post('requests/:id/still-standing')
  async stillStanding(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.prayerService.markStillStanding(id, person.sub);
  }
}
