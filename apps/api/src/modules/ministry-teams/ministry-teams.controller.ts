import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { MinistryTeamsService } from './ministry-teams.service';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

function isAdmin(person: JwtPayload): boolean {
  return person.roles.includes('ADMIN') || person.roles.includes('SUPER_ADMIN');
}

@ApiTags('MinistryTeams')
@Controller('ministry-teams')
export class MinistryTeamsController {
  constructor(private readonly ministryTeamsService: MinistryTeamsService) {}

  @Get()
  async list(@CurrentPerson() person: JwtPayload) {
    return this.ministryTeamsService.findTeamsFor(person.sub, isAdmin(person));
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post()
  async create(@Body('name') name: string) {
    return this.ministryTeamsService.create(name);
  }

  @Get(':id')
  async getTeam(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.ministryTeamsService.findByIdFor(id, person.sub, isAdmin(person));
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN', 'TEAM_HOD')
  @Post(':id/members')
  async addMember(@Param('id') id: string, @Body('personId') personId: string) {
    return this.ministryTeamsService.addMember(id, personId);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN', 'TEAM_HOD')
  @Delete(':id/members/:personId')
  async removeMember(@Param('id') id: string, @Param('personId') personId: string) {
    await this.ministryTeamsService.removeMember(id, personId);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/hod')
  async changeHod(@Param('id') id: string, @Body('personId') personId: string) {
    return this.ministryTeamsService.changeHod(id, personId);
  }
}
