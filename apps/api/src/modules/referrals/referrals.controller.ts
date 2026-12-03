import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ReferralsService } from './referrals.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Referrals')
@Controller('referrals')
export class ReferralsController {
  constructor(private readonly referralsService: ReferralsService) {}

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get('leaderboard')
  async leaderboard(@Query('period') period?: 'month' | 'all') {
    return this.referralsService.findLeaderboard(period);
  }

  @Get('me')
  async mine(@CurrentPerson() person: JwtPayload) {
    return this.referralsService.findMine(person.sub);
  }
}
