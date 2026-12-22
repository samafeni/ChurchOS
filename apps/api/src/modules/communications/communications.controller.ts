import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommunicationsService } from './communications.service';
import { CreateBroadcastDto, UpdateTemplateDto } from './dto/communications.dto';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Communications')
@Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
@Controller('communications')
export class CommunicationsController {
  constructor(private readonly communicationsService: CommunicationsService) {}

  /** Which channels can send right now (texts need Twilio set up). */
  @Get('channels')
  channels() {
    return this.communicationsService.channels();
  }

  @Get('broadcasts')
  async listBroadcasts() {
    return this.communicationsService.findAllBroadcasts();
  }

  @Post('broadcasts')
  async createBroadcast(@Body() dto: CreateBroadcastDto) {
    return this.communicationsService.createBroadcast(dto);
  }

  @Get('broadcasts/:id')
  async getBroadcast(@Param('id') id: string) {
    return this.communicationsService.findBroadcastById(id);
  }

  @Get('templates')
  async listTemplates() {
    return this.communicationsService.listTemplates();
  }

  @Patch('templates/:key')
  async updateTemplate(@Param('key') key: string, @Body() dto: UpdateTemplateDto) {
    return this.communicationsService.updateTemplate(key, dto);
  }
}
