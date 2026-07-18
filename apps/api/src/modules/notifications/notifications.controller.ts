import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('me')
  async mine(@Query('unreadOnly') unreadOnly: string | undefined, @CurrentPerson() person: JwtPayload) {
    return this.notificationsService.findMine(person.sub, unreadOnly === 'true');
  }

  @Get('me/preferences')
  async getPreferences(@CurrentPerson() person: JwtPayload) {
    return this.notificationsService.getPreferences(person.sub);
  }

  @Patch('me/preferences')
  async updatePreferences(@Body() preferences: Record<string, string[]>, @CurrentPerson() person: JwtPayload) {
    return this.notificationsService.updatePreferences(person.sub, preferences);
  }

  @Patch(':id/read')
  async markRead(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.notificationsService.markRead(id, person.sub);
  }
}
