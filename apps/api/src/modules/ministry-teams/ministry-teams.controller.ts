import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MinistryTeamsService } from './ministry-teams.service';

@ApiTags('MinistryTeams')
@Controller('ministry-teams')
export class MinistryTeamsController {
  constructor(private readonly ministryteamsService: MinistryTeamsService) {}
}
