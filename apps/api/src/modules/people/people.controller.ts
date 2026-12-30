import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PeopleService } from './people.service';
import { PeopleMergeService } from './people-merge.service';
import { ImNewDto } from './dto/im-new.dto';
import { MemberFormDto } from './dto/member-form.dto';
import { PhotoUploadDto, UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { CreatePersonAdminDto, UpdatePersonAdminDto, AddPastoralNoteDto } from './dto/admin-people.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { SetRolesDto, SetVulnerableDto } from './dto/set-roles.dto';
import { AddPartnerDto, HouseholdSizeDto, JoinHouseholdDto, SaveMyHouseholdDto, UpdateChildDto, UpdateMemberDto } from './dto/my-household.dto';

@ApiTags('People')
@Controller('people')
export class PeopleController {
  constructor(
    private readonly peopleService: PeopleService,
    private readonly merger: PeopleMergeService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('public/im-new')
  async imNew(@Body() dto: ImNewDto) {
    return this.peopleService.createVisitor(dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('public/member-form')
  async memberForm(@Body() dto: MemberFormDto) {
    // Public endpoint: return only what the form needs, never the record.
    const person = await this.peopleService.completeMemberForm(dto);
    return { firstName: person.firstName, memberNumber: person.memberNumber };
  }

  @Get('me')
  async me(@CurrentPerson() person: JwtPayload) {
    return this.peopleService.findMe(person.sub);
  }

  @Patch('me')
  async updateMe(@Body() dto: UpdateMyProfileDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.updateMe(person.sub, dto);
  }

  // Profile photo: the browser sends a small, already-cropped image.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('me/photo')
  async setMyPhoto(@Body() dto: PhotoUploadDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.setMyPhoto(person.sub, dto.dataUrl);
  }

  @Delete('me/photo')
  async removeMyPhoto(@CurrentPerson() person: JwtPayload) {
    return this.peopleService.removePhoto(person.sub);
  }

  // Admins can take down an unsuitable photo.
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Delete(':id/photo')
  async removePhoto(@Param('id') id: string) {
    return this.peopleService.removePhoto(id);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Get('me/export')
  async exportMe(@CurrentPerson() person: JwtPayload) {
    return this.peopleService.exportMyData(person.sub);
  }

  @Get('me/household')
  async myHousehold(@CurrentPerson() person: JwtPayload) {
    return this.peopleService.getMyHousehold(person.sub);
  }

  @Put('me/household')
  async saveMyHousehold(@Body() dto: SaveMyHouseholdDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.saveMyHousehold(person.sub, dto);
  }

  @Put('me/household/size')
  async setHouseholdSize(@Body() dto: HouseholdSizeDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.setHouseholdSize(person.sub, dto.size);
  }

  @Patch('me/household/children/:childId')
  async updateChild(@Param('childId') childId: string, @Body() dto: UpdateChildDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.updateChild(person.sub, childId, dto);
  }

  @Delete('me/household/children/:childId')
  async removeChild(@Param('childId') childId: string, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.removeChild(person.sub, childId);
  }

  @Patch('me/household/members/:memberId')
  async updateMember(@Param('memberId') memberId: string, @Body() dto: UpdateMemberDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.updateHouseholdMember(person.sub, memberId, dto);
  }

  @Delete('me/household/members/:memberId')
  async removeMember(@Param('memberId') memberId: string, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.removeHouseholdMember(person.sub, memberId);
  }

  @Post('me/household/members/:memberId/make-head')
  async makeHead(@Param('memberId') memberId: string, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.makeHouseholdHead(person.sub, memberId);
  }

  @Post('me/household/partner')
  async addPartner(@Body() dto: AddPartnerDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.addPartner(person.sub, dto);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('household/join')
  async joinHousehold(@Body() dto: JoinHouseholdDto) {
    return this.peopleService.joinHousehold(dto.token);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get()
  async list(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('pastoralStatus') pastoralStatus?: string,
    @Query('teamId') teamId?: string,
    @Query('missing') missing?: string,
  ) {
    return this.peopleService.findAllAdmin({
      missing: missing === '1',
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      q,
      status,
      pastoralStatus,
      teamId,
    });
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post()
  async create(@Body() dto: CreatePersonAdminDto) {
    return this.peopleService.createByAdmin(dto);
  }

  // Access rights. Admins can see them; only a Super Admin can change them,
  // and Super Admin can only go to accounts at the church's own email domain.
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get(':id/roles')
  async getRoles(@Param('id') id: string) {
    return this.peopleService.getRoles(id);
  }

  @Roles('SUPER_ADMIN')
  @Post(':id/2fa/reset')
  async resetTwoFactor(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.resetTwoFactor(id, person.sub);
  }

  @Roles('SUPER_ADMIN')
  @Put(':id/roles')
  async setRoles(@Param('id') id: string, @Body() dto: SetRolesDto, @CurrentPerson() actor: JwtPayload) {
    return this.peopleService.setRoles(id, dto.roles, actor.sub);
  }

  // Pastors-only safeguarding flag: Super Admins only.
  @Roles('SUPER_ADMIN')
  @Get('vulnerable')
  async listVulnerable() {
    return this.peopleService.listVulnerable();
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get(':id/follow-ups')
  async followUps(@Param('id') id: string) {
    return this.peopleService.followUps(id);
  }

  @Roles('SUPER_ADMIN')
  @Get(':id/vulnerable')
  async getVulnerable(@Param('id') id: string) {
    return this.peopleService.getVulnerable(id);
  }

  @Roles('SUPER_ADMIN')
  @Put(':id/vulnerable')
  async setVulnerable(@Param('id') id: string, @Body() dto: SetVulnerableDto, @CurrentPerson() actor: JwtPayload) {
    return this.peopleService.setVulnerable(id, dto, actor.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.peopleService.findByIdAdmin(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Patch(':id')
  async updateById(@Param('id') id: string, @Body() dto: UpdatePersonAdminDto, @CurrentPerson() actor: JwtPayload) {
    return this.peopleService.updateByIdAdmin(id, dto, actor.sub);
  }

  /** Super Admin: inboxes that get a copy of every email sent to this person. */
  @Roles('SUPER_ADMIN')
  @Put(':id/email-copies')
  async setEmailCopies(@Param('id') id: string, @Body() body: { emails?: string[] }, @CurrentPerson() actor: JwtPayload) {
    return this.peopleService.setEmailCopies(id, body?.emails, actor.sub);
  }

  /** Super Admin: merge a duplicate record into this one (the duplicate is deleted). */
  @Roles('SUPER_ADMIN')
  @Post(':id/merge')
  async merge(@Param('id') id: string, @Body() body: { duplicateId?: string }, @CurrentPerson() actor: JwtPayload) {
    return this.merger.merge(id, String(body?.duplicateId ?? ''), actor.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Delete(':id')
  async anonymize(@Param('id') id: string) {
    return this.peopleService.anonymizeAdmin(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get(':id/pastoral-notes')
  async listPastoralNotes(@Param('id') id: string) {
    return this.peopleService.listPastoralNotes(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/pastoral-notes')
  async addPastoralNote(@Param('id') id: string, @Body() dto: AddPastoralNoteDto, @CurrentPerson() person: JwtPayload) {
    return this.peopleService.addPastoralNote(id, person.sub, dto.content);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get(':id/activity-log')
  async activityLog(@Param('id') id: string) {
    return this.peopleService.listActivityLog(id);
  }
}
