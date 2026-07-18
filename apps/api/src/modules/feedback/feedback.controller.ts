import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { FeedbackService } from './feedback.service';
import { CreateFeedbackDto } from './dto/create-feedback.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Feedback')
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  // Doubles as the Contact page's general-inquiry endpoint (type=GENERAL,
  // guestName/guestEmail set) — see the schema note on Feedback.guestEmail.
  // Public for guests; attaches personId automatically for portal
  // submissions with a valid session (JwtAuthGuard's optional-auth
  // behavior for @Public() routes).
  @Public()
  @Post()
  async create(@Body() dto: CreateFeedbackDto, @CurrentPerson() person: JwtPayload | undefined) {
    return this.feedbackService.create(dto, person?.sub);
  }
}
