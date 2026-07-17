import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { EventType } from '@prisma/client';
import { EventsService } from './events.service';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Public()
  @Get()
  async list(@Query('limit') limit?: string, @Query('type') type?: EventType) {
    return this.eventsService.findUpcomingPublic(limit ? parseInt(limit, 10) : undefined, type);
  }
}
