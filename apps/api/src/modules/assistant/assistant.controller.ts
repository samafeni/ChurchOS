import { BadRequestException, Body, Controller, ForbiddenException, Get, Header, HttpCode, Logger, Param, Post, Query, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PASTORAL_ROLES } from '../../common/auth/staff-roles';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { AssistantService, InboundWhatsApp } from './assistant.service';
import { isValidTwilioSignature } from './twilio-signature';

class StaffReplyDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1400)
  text!: string;
}

class WebChatDto {
  @Matches(/^[a-zA-Z0-9-]{16,64}$/)
  sessionId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  text!: string;
}

class ModeDto {
  @IsIn(['HUMAN', 'ASSISTANT'])
  mode!: 'HUMAN' | 'ASSISTANT';
}

// The Pastor's Assistant inbox is pastoral care (church-config superAdminsOnly).
const STAFF = PASTORAL_ROLES;

@ApiTags('Assistant')
@Controller('assistant')
export class AssistantController {
  private readonly logger = new Logger(AssistantController.name);
  constructor(
    private readonly assistant: AssistantService,
    private readonly config: ConfigService,
  ) {}

  // Twilio calls this for every WhatsApp message. We answer at once (Twilio
  // gives up after 15s) and reply through the API when the assistant is done.
  @Public()
  @SkipThrottle()
  @Post('whatsapp')
  @HttpCode(200)
  @Header('Content-Type', 'text/xml')
  inbound(@Body() body: Record<string, string>, @Req() req: Request): string {
    const token = this.config.get<string>('twilio.authToken') ?? '';
    const site = (this.config.get<string>('frontendUrl') ?? '').replace(/\/$/, '');
    const urls = [this.config.get<string>('twilio.webhookUrl'), `${site}/api/assistant/whatsapp`].filter(Boolean) as string[];
    const sig = req.header('x-twilio-signature');
    if (!urls.some((u) => isValidTwilioSignature(token, u, body, sig))) {
      this.logger.warn('WhatsApp webhook with a bad signature was ignored');
      throw new ForbiddenException();
    }
    setImmediate(() => void this.assistant.handleInbound(body as InboundWhatsApp).catch((err) => this.logger.error(`Inbound WhatsApp failed: ${(err as Error).message}`)));
    return '<Response></Response>';
  }

  // Website chat (public). Tight rate limit: it costs money per message.
  @Public()
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @Post('web')
  web(@Body() dto: WebChatDto) {
    return this.assistant.webChat(dto.sessionId, dto.text.trim());
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get('web/:sessionId')
  webMessages(@Param('sessionId') sessionId: string) {
    if (!/^[a-zA-Z0-9-]{16,64}$/.test(sessionId)) throw new BadRequestException();
    return this.assistant.webMessages(sessionId);
  }

  @Roles(...STAFF)
  @Post('test')
  test(@Body() dto: StaffReplyDto, @CurrentPerson() me: { sub: string }) {
    return this.assistant.testChat(me.sub, dto.text);
  }

  @Roles(...STAFF)
  @Post('test/reset')
  resetTest(@CurrentPerson() me: { sub: string }) {
    return this.assistant.resetTest(me.sub);
  }

  @Roles(...STAFF)
  @Get('conversations')
  list(@Query('filter') filter: 'NEEDS_HUMAN' | 'ALL' | undefined, @CurrentPerson() me: { roles: string[] }) {
    return this.assistant.list(filter, me.roles);
  }

  @Roles(...STAFF)
  @Get('conversations/:id')
  get(@Param('id') id: string, @CurrentPerson() me: { roles: string[] }) {
    return this.assistant.get(id, me.roles);
  }

  @Roles(...STAFF)
  @Post('conversations/:id/reply')
  async reply(@Param('id') id: string, @Body() dto: StaffReplyDto, @CurrentPerson() me: { sub: string; roles: string[] }) {
    try {
      return await this.assistant.staffReply(id, me.sub, dto.text, me.roles);
    } catch (err) {
      if (err instanceof ForbiddenException) throw err;
      throw new BadRequestException((err as Error).message);
    }
  }

  @Roles(...STAFF)
  @Post('conversations/:id/mode')
  mode(@Param('id') id: string, @Body() dto: ModeDto, @CurrentPerson() me: { sub: string; roles: string[] }) {
    return this.assistant.setMode(id, me.sub, dto.mode, me.roles);
  }
}
