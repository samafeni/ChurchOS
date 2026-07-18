import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { EventType } from '@prisma/client';
import { EventsService } from './events.service';
import { CreateEventRsvpDto } from './dto/create-event-rsvp.dto';
import { PublicCaptureDto } from './dto/public-capture.dto';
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

  // Static path — must stay declared before GET /events/:id.
  @Public()
  @Post('public-capture')
  async publicCapture(@Body() dto: PublicCaptureDto) {
    return this.eventsService.publicCapture(dto);
  }

  @Public()
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.eventsService.findByIdPublic(id);
  }

  @Public()
  @Post(':id/rsvp')
  async rsvp(@Param('id') id: string, @Body() dto: CreateEventRsvpDto) {
    return this.eventsService.rsvp(id, dto);
  }
}
