import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MinistryTeamsService } from './ministry-teams.service';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('MinistryTeams')
@Controller('ministry-teams')
export class MinistryTeamsController {
  constructor(private readonly ministryTeamsService: MinistryTeamsService) {}

  @Get()
  async myTeams(@CurrentPerson() person: JwtPayload) {
    return this.ministryTeamsService.findMyTeams(person.sub);
  }

  @Get(':id')
  async getTeam(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.ministryTeamsService.findByIdForPerson(id, person.sub);
  }
}
