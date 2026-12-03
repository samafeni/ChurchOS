import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FeedbackStatus } from '@prisma/client';
import { FeedbackService } from './feedback.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Feedback')
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get()
  async list(@Query('status') status?: FeedbackStatus) {
    return this.feedbackService.findAll(status);
  }

  // Doubles as the Contact page's general-inquiry endpoint (type=GENERAL,
  // guestName/guestEmail set) — see the schema note on Feedback.guestEmail.
  // Public for guests; attaches personId automatically for portal
  // submissions with a valid session (JwtAuthGuard's optional-auth
  // behavior for @Public() routes).
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  async create(@Body() dto: CreateFeedbackDto, @CurrentPerson() person: JwtPayload | undefined) {
    return this.feedbackService.create(dto, person?.sub);
  }

  // Static path — must stay declared before PATCH /feedback/:id, or Nest's
  // routing would treat "analytics" as an :id.
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get('analytics')
  async analytics() {
    return this.feedbackService.analytics();
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Patch(':id')
  async updateStatus(@Param('id') id: string, @Body('status') status: FeedbackStatus) {
    return this.feedbackService.updateStatus(id, status);
  }
}
