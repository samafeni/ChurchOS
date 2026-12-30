import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { ChecklistInput, QaService, ResultInput } from './qa.service';

// Quality Assurance: open to every signed-in person; the service checks who
// may see or fill in what (QA officers, staff, heads of department).
@ApiTags('Quality assurance')
@Controller('qa')
export class QaController {
  constructor(private readonly qa: QaService) {}

  @Get('my')
  my(@CurrentPerson() p: JwtPayload) {
    return this.qa.myChecks(p);
  }

  @Get('check/:serviceId/:checklistId')
  form(@CurrentPerson() p: JwtPayload, @Param('serviceId') serviceId: string, @Param('checklistId') checklistId: string, @Query('round', new ParseIntPipe({ optional: true })) round?: number) {
    return this.qa.form(p, serviceId, checklistId, round ?? 0);
  }

  @Put('check/:serviceId/:checklistId')
  submit(@CurrentPerson() p: JwtPayload, @Param('serviceId') serviceId: string, @Param('checklistId') checklistId: string, @Body() body: { round?: number; results: ResultInput[]; notes?: string }) {
    return this.qa.submit(p, serviceId, checklistId, Number(body?.round ?? 0), body?.results, body?.notes ?? null);
  }

  @Post('runs/:id/verify')
  verify(@CurrentPerson() p: JwtPayload, @Param('id') id: string, @Body() body: { failedItemIds?: string[]; note?: string }) {
    return this.qa.verify(p, id, Array.isArray(body?.failedItemIds) ? body.failedItemIds : [], body?.note ?? null);
  }

  @Get('board/:serviceId')
  board(@CurrentPerson() p: JwtPayload, @Param('serviceId') serviceId: string) {
    return this.qa.board(p, serviceId);
  }

  @Get('issues')
  issues(@CurrentPerson() p: JwtPayload, @Query('status') status?: string) {
    return this.qa.issues(p, status === 'RESOLVED' ? 'RESOLVED' : 'OPEN');
  }

  @Post('issues/:id/resolve')
  resolve(@CurrentPerson() p: JwtPayload, @Param('id') id: string, @Body() body: { resolution?: string }) {
    return this.qa.resolveIssue(p, id, String(body?.resolution ?? ''));
  }

  @Get('checklists')
  checklists(@CurrentPerson() p: JwtPayload) {
    return this.qa.checklists(p);
  }

  @Post('checklists')
  create(@CurrentPerson() p: JwtPayload, @Body() body: ChecklistInput) {
    return this.qa.saveChecklist(p, null, body);
  }

  @Put('checklists/:id')
  update(@CurrentPerson() p: JwtPayload, @Param('id') id: string, @Body() body: ChecklistInput) {
    return this.qa.saveChecklist(p, id, body);
  }

  @Delete('checklists/:id')
  remove(@CurrentPerson() p: JwtPayload, @Param('id') id: string) {
    return this.qa.deleteChecklist(p, id);
  }

  @Put('officers/:personId')
  setOfficer(@CurrentPerson() p: JwtPayload, @Param('personId') personId: string, @Body() body: { on?: boolean }) {
    return this.qa.setOfficer(p, personId, body?.on !== false);
  }

  @Get('checkin-poster')
  poster(@CurrentPerson() p: JwtPayload) {
    return this.qa.checkinPoster(p);
  }

  @Post('checkin')
  checkin(@CurrentPerson() p: JwtPayload, @Body() body: { k?: string }) {
    return this.qa.checkin(p, String(body?.k ?? ''));
  }
}
