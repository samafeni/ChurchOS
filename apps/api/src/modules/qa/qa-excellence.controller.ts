import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import { QaServiceKind } from '@prisma/client';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { monthOf, QaExcellenceService } from './qa-excellence.service';

// QA phase 2: order of service, congregation feedback, monthly scorecards.
@ApiTags('Quality assurance')
@Controller('qa')
export class QaExcellenceController {
  constructor(private readonly x: QaExcellenceService) {}

  @Get('programme')
  programme(@CurrentPerson() p: JwtPayload) {
    return this.x.programme(p);
  }

  @Put('programme/:kind')
  saveProgramme(@CurrentPerson() p: JwtPayload, @Param('kind') kind: QaServiceKind, @Body() body: { items?: { label: string; minutes: number }[] }) {
    return this.x.saveProgramme(p, kind, body?.items ?? []);
  }

  @Get('running/:serviceId')
  running(@CurrentPerson() p: JwtPayload, @Param('serviceId') id: string) {
    return this.x.runningOrder(p, id);
  }

  @Post('running/:serviceId/start/:segmentId')
  start(@CurrentPerson() p: JwtPayload, @Param('serviceId') id: string, @Param('segmentId') seg: string) {
    return this.x.startSegment(p, id, seg);
  }

  @Post('running/:serviceId/end')
  end(@CurrentPerson() p: JwtPayload, @Param('serviceId') id: string) {
    return this.x.endService(p, id);
  }

  @Post('running/:serviceId/undo')
  undo(@CurrentPerson() p: JwtPayload, @Param('serviceId') id: string) {
    return this.x.undo(p, id);
  }

  @Get('feedback/open')
  feedbackOpen(@CurrentPerson() p: JwtPayload) {
    return this.x.feedbackOpen(p.sub);
  }

  @Post('feedback')
  feedback(@CurrentPerson() p: JwtPayload, @Body() body: Record<string, unknown>) {
    return this.x.giveFeedback(p.sub, body as never);
  }

  // Visitors and anyone not signed in (QR on the screen).
  @Public()
  @Get('feedback/public/open')
  feedbackOpenPublic() {
    return this.x.feedbackOpen(null);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('feedback/public')
  feedbackPublic(@Body() body: Record<string, unknown>) {
    return this.x.giveFeedback(null, body as never);
  }

  @Get('scorecards')
  scorecards(@CurrentPerson() p: JwtPayload, @Query('month') month?: string) {
    return this.x.scorecards(p, month || monthOf(new Date()));
  }

  @Get('scorecards/:teamId')
  scorecard(@CurrentPerson() p: JwtPayload, @Param('teamId') teamId: string, @Query('month') month?: string) {
    return this.x.scorecard(p, teamId, month || monthOf(new Date()));
  }

  @Put('scorecards/:teamId')
  save(@CurrentPerson() p: JwtPayload, @Param('teamId') teamId: string, @Query('month') month: string, @Body() body: { overrides?: Record<string, number | null>; comment?: string; publish?: boolean }) {
    return this.x.saveScorecard(p, teamId, month || monthOf(new Date()), body ?? {});
  }

  @Post('scorecards/:teamId/reply')
  reply(@CurrentPerson() p: JwtPayload, @Param('teamId') teamId: string, @Query('month') month: string, @Body() body: { text?: string }) {
    return this.x.respond(p, teamId, month || monthOf(new Date()), String(body?.text ?? ''));
  }
}
