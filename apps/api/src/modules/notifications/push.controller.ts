import { church } from '@churchos/church-config';
import { Body, Controller, Delete, Get, Headers, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { PushService } from './push.service';

// Church app alerts: signed-in members turn them on for each device.
@ApiTags('App alerts')
@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get('public-key')
  async key() {
    return { publicKey: await this.push.publicKey() };
  }

  @Post('subscribe')
  subscribe(@CurrentPerson() p: JwtPayload, @Body() body: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }, @Headers('user-agent') ua?: string) {
    return this.push.subscribe(p.sub, body, ua);
  }

  @Delete('subscribe')
  unsubscribe(@CurrentPerson() p: JwtPayload, @Body() body: { endpoint?: string }) {
    return this.push.unsubscribe(p.sub, String(body?.endpoint ?? ''));
  }

  @Post('test')
  async test(@CurrentPerson() p: JwtPayload) {
    const sent = await this.push.send([p.sub], { title: church.app.name, body: 'Alerts are working on this device. God bless you!', url: '/portal' });
    return { sent };
  }
}
