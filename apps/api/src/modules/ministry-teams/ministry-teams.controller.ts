import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { GroupKind } from '@prisma/client';
import { MinistryTeamsService, isStaff } from './ministry-teams.service';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

// Departments and fellowships. Permissions beyond "signed in" are checked in
// the service: church admins and the group's head manage; unit leaders
// message their unit and take its attendance.
@ApiTags('MinistryTeams')
@Controller('ministry-teams')
export class MinistryTeamsController {
  constructor(private readonly teams: MinistryTeamsService) {}

  @Get()
  async list(@CurrentPerson() person: JwtPayload) {
    return this.teams.findTeamsFor(person.sub, isStaff(person.roles));
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post()
  async create(@Body() body: { name: string; kind?: GroupKind; description?: string }) {
    const kind = body.kind === GroupKind.FELLOWSHIP ? GroupKind.FELLOWSHIP : GroupKind.DEPARTMENT;
    return this.teams.create(body.name, kind, body.description);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('fellowships/sync')
  async syncFellowships() {
    return this.teams.syncFellowships();
  }

  @Get(':id')
  async getTeam(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.teams.findByIdFor(id, person.sub, person.roles);
  }

  @Get(':id/candidates')
  async candidates(@Param('id') id: string, @Query('q') q: string, @Query('all') all: string, @CurrentPerson() person: JwtPayload) {
    return this.teams.candidates(id, q, person.sub, person.roles, all === '1');
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: { name?: string; description?: string }) {
    return this.teams.update(id, body);
  }

  @Post(':id/members')
  async addMember(@Param('id') id: string, @Body() body: { personId: string; unitId?: string }, @CurrentPerson() person: JwtPayload) {
    return this.teams.addMember(id, body.personId, { id: person.sub, roles: person.roles }, body.unitId);
  }

  @Patch(':id/members/:personId')
  async place(@Param('id') id: string, @Param('personId') memberId: string, @Body() body: { unitId?: string | null; isUnitLeader?: boolean }, @CurrentPerson() person: JwtPayload) {
    return this.teams.setPlacement(id, memberId, body, person.sub, person.roles);
  }

  @Delete(':id/members/:personId')
  async removeMember(@Param('id') id: string, @Param('personId') memberId: string, @CurrentPerson() person: JwtPayload) {
    await this.teams.removeMember(id, memberId, { id: person.sub, roles: person.roles });
  }

  @Post(':id/hod')
  async changeHod(@Param('id') id: string, @Body('personId') personId: string, @CurrentPerson() person: JwtPayload) {
    return this.teams.changeHod(id, personId, { id: person.sub, roles: person.roles });
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/overseers')
  async addOverseer(@Param('id') id: string, @Body('personId') personId: string, @CurrentPerson() person: JwtPayload) {
    return this.teams.addOverseer(id, personId, person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Delete(':id/overseers/:personId')
  async removeOverseer(@Param('id') id: string, @Param('personId') personId: string, @CurrentPerson() person: JwtPayload) {
    await this.teams.removeOverseer(id, personId, person.sub);
  }

  @Post(':id/units')
  async addUnit(@Param('id') id: string, @Body('name') name: string, @CurrentPerson() person: JwtPayload) {
    return this.teams.addUnit(id, name, person.sub, person.roles);
  }

  @Patch(':id/units/:unitId')
  async renameUnit(@Param('id') id: string, @Param('unitId') unitId: string, @Body('name') name: string, @CurrentPerson() person: JwtPayload) {
    return this.teams.renameUnit(id, unitId, name, person.sub, person.roles);
  }

  @Delete(':id/units/:unitId')
  async removeUnit(@Param('id') id: string, @Param('unitId') unitId: string, @CurrentPerson() person: JwtPayload) {
    await this.teams.removeUnit(id, unitId, person.sub, person.roles);
  }

  @Post(':id/message')
  async message(@Param('id') id: string, @Body() body: { subject: string; body: string; unitId?: string; sms?: boolean }, @CurrentPerson() person: JwtPayload) {
    return this.teams.message(id, body, person.sub, person.roles);
  }

  @Get(':id/units/:unitId/attendance')
  async unitAttendance(@Param('id') id: string, @Param('unitId') unitId: string, @CurrentPerson() person: JwtPayload) {
    return this.teams.unitAttendance(id, unitId, person.sub, person.roles);
  }

  @Post(':id/units/:unitId/attendance')
  async saveUnitAttendance(@Param('id') id: string, @Param('unitId') unitId: string, @Body() body: { date: string; presentIds: string[] }, @CurrentPerson() person: JwtPayload) {
    return this.teams.saveUnitAttendance(id, unitId, body, person.sub, person.roles);
  }
}
