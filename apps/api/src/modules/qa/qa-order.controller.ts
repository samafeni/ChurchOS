import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { QaOrderService } from './qa-order.service';

// Order of service: templates, each service's own order with who takes each part, and sending it out.
@ApiTags('Quality assurance')
@Controller('qa/order')
export class QaOrderController {
  constructor(private readonly o: QaOrderService) {}

  @Get('templates')
  templates(@CurrentPerson() p: JwtPayload) {
    return this.o.templates(p);
  }

  @Post('templates')
  createTemplate(@CurrentPerson() p: JwtPayload, @Body() body: { name?: string }) {
    return this.o.createTemplate(p, String(body?.name ?? ''));
  }

  @Put('templates/:key')
  saveTemplate(@CurrentPerson() p: JwtPayload, @Param('key') key: string, @Body() body: { name?: string; items?: unknown }) {
    return this.o.saveTemplate(p, key, body ?? {});
  }

  @Delete('templates/:id')
  deleteTemplate(@CurrentPerson() p: JwtPayload, @Param('id') id: string) {
    return this.o.deleteTemplate(p, id);
  }

  @Get('services')
  services(@CurrentPerson() p: JwtPayload) {
    return this.o.services(p);
  }

  @Post('services')
  createEvent(@CurrentPerson() p: JwtPayload, @Body() body: { name?: string; date?: string; time?: string; minutes?: number; templateId?: string | null }) {
    return this.o.createEvent(p, body ?? {});
  }

  @Get('services/:id')
  order(@CurrentPerson() p: JwtPayload, @Param('id') id: string) {
    return this.o.order(p, id);
  }

  @Put('services/:id')
  save(@CurrentPerson() p: JwtPayload, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.o.saveOrder(p, id, (body ?? {}) as never);
  }

  @Post('services/:id/template')
  apply(@CurrentPerson() p: JwtPayload, @Param('id') id: string, @Body() body: { key?: string }) {
    return this.o.applyTemplate(p, id, String(body?.key ?? ''));
  }

  @Post('services/:id/send')
  send(@CurrentPerson() p: JwtPayload, @Param('id') id: string) {
    return this.o.send(p, id);
  }

  @Delete('services/:id')
  remove(@CurrentPerson() p: JwtPayload, @Param('id') id: string) {
    return this.o.deleteEvent(p, id);
  }

  @Get('people')
  people(@CurrentPerson() p: JwtPayload, @Query('q') q?: string) {
    return this.o.people(p, q ?? '');
  }

  @Get('teams')
  teams(@CurrentPerson() p: JwtPayload) {
    return this.o.teams(p);
  }
}
