import { ForbiddenException } from '@nestjs/common';
import { DutiesService } from '../duties/duties.service';
import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FamilyRegistrationService } from './family-registration.service';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { ApiTags } from '@nestjs/swagger';
import { FamiliesService } from './families.service';
import { CreateFamilyChildDto, CreateFamilyDto, UpdateFamilyChildDto, UpdateFamilyDto } from './dto/families.dto';
import { Roles } from '../../common/decorators/roles.decorator';

// Admin-only for now (ADMIN/SUPER_ADMIN) — the Phase 4 contract also lists
// SELF (a member managing their own household from the portal), but that's
// Member Portal scope that was never built in Phase 10 either. Flagged as a
// follow-up, not part of standing up the Admin Portal's Families section.
@ApiTags('Families')
@Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
@Controller('families')
export class FamiliesController {
  constructor(
    private readonly familiesService: FamiliesService,
    private readonly registration: FamilyRegistrationService,
    private readonly duties: DutiesService,
  ) {}

  // Welcome gifts are handed out by Protocol and the QA officers (Bro Titus).
  private async mustGiftCheck(p: JwtPayload) {
    if (!(await this.duties.forPerson(p.sub, p.roles)).giftCheck) throw new ForbiddenException('Welcome gifts are handed out by the Protocol team.');
  }

  // Protocol team on Sunday: look up a family's welcome-gift code and mark
  // the gift as handed over (one per household). Workers can do this too.
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN', 'WORKER', 'MEMBER')
  @Get('gift/:code')
  async findByGiftCode(@Param('code') code: string, @CurrentPerson() person: JwtPayload) {
    await this.mustGiftCheck(person);
    return this.registration.findByGiftCode(code);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN', 'WORKER', 'MEMBER')
  @Post(':id/gift-collected')
  async markGiftCollected(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    await this.mustGiftCheck(person);
    return this.registration.markGiftCollected(id, person.sub);
  }

  @Get()
  async list(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.familiesService.findAll(page ? parseInt(page, 10) : undefined, limit ? parseInt(limit, 10) : undefined);
  }

  @Post()
  async create(@Body() dto: CreateFamilyDto) {
    return this.familiesService.create(dto);
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.familiesService.findById(id);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateFamilyDto) {
    return this.familiesService.update(id, dto);
  }

  @Post(':id/head')
  async setHead(@Param('id') id: string, @Body('personId') personId: string, @CurrentPerson() person: JwtPayload) {
    return this.familiesService.setHead(id, personId, person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.familiesService.remove(id, person.sub);
  }

  @Post(':id/children')
  async addChild(@Param('id') id: string, @Body() dto: CreateFamilyChildDto) {
    return this.familiesService.addChild(id, dto);
  }

  @Patch(':id/children/:childId')
  async updateChild(@Param('id') id: string, @Param('childId') childId: string, @Body() dto: UpdateFamilyChildDto, @CurrentPerson() actor: JwtPayload) {
    return this.familiesService.updateChild(id, childId, dto, actor.sub);
  }

  @Delete(':id/children/:childId')
  async removeChild(@Param('id') id: string, @Param('childId') childId: string) {
    await this.familiesService.removeChild(id, childId);
    return { removed: true };
  }
}
