import { CHURCH_TEAMS_LINK } from '../ministry-teams/ministry-teams.service';
import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Param, Post, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { EventType, EventPublishState } from '@prisma/client';
import { EventsService } from './events.service';
import { CreateEventRsvpDto } from './dto/create-event-rsvp.dto';
import { PublicCaptureDto } from './dto/public-capture.dto';
import { CreateEventDto, UpdateEventDto, PostponeEventDto } from './dto/admin-event.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

function isAdmin(person?: JwtPayload): boolean {
  return !!person && (person.roles.includes('ADMIN') || person.roles.includes('SUPER_ADMIN'));
}

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  // Public sees upcoming/published only; ADMIN/SUPER_ADMIN (if logged in —
  // see JwtAuthGuard's optional-auth on @Public() routes) sees everything,
  // including drafts and past events, for the admin list view (§11.7).
  @Public()
  @Get()
  async list(
    @Query('limit') limit?: string,
    @Query('type') type?: EventType,
    @CurrentPerson() person?: JwtPayload,
  ) {
    if (isAdmin(person)) return this.eventsService.findAllAdmin();
    return this.eventsService.findUpcomingPublic(limit ? parseInt(limit, 10) : undefined, type);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post()
  async create(@Body() dto: CreateEventDto) {
    return this.eventsService.createAdmin(dto);
  }

  // Static path — must stay declared before GET /events/:id.
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('public-capture')
  async publicCapture(@Body() dto: PublicCaptureDto) {
    return this.eventsService.publicCapture(dto);
  }

  // @Public() with optional auth — admins can view drafts (needed to edit
  // them), the public cannot.
  @Public()
  @Get(':id')
  async getById(@Param('id') id: string, @CurrentPerson() person?: JwtPayload) {
    const event = await this.eventsService.findById(id, isAdmin(person));
    // The weekly midweek service is always on the church's Teams meeting.
    const link = event.onlineJoinLink || (event.type === 'MIDWEEK' && event.format !== 'IN_PERSON' ? CHURCH_TEAMS_LINK : null);
    // An event that asks for name and email first hands its link out only after that.
    return { ...event, onlineJoinLink: event.requiresPreCapture && !isAdmin(person) ? null : link };
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateEventDto) {
    return this.eventsService.updateAdmin(id, dto);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/publish')
  async publish(@Param('id') id: string, @Body('publishState') publishState: EventPublishState) {
    return this.eventsService.publish(id, publishState ?? EventPublishState.SENT);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/cancel')
  async cancel(@Param('id') id: string) {
    return this.eventsService.cancel(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/postpone')
  async postpone(@Param('id') id: string, @Body() dto: PostponeEventDto) {
    return this.eventsService.postpone(id, dto);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get(':id/rsvps')
  async rsvps(@Param('id') id: string) {
    return this.eventsService.findRsvps(id);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/rsvp')
  async rsvp(@Param('id') id: string, @Body() dto: CreateEventRsvpDto) {
    return this.eventsService.rsvp(id, dto);
  }
}
