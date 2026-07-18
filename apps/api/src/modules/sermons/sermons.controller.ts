import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SermonsService } from './sermons.service';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Sermons')
@Controller('sermons')
export class SermonsController {
  constructor(private readonly sermonsService: SermonsService) {}

  // Static path — must stay declared before GET /sermons/:id, or Nest's
  // routing would treat "live-status" as an :id.
  @Public()
  @Get('live-status')
  async liveStatus() {
    return this.sermonsService.getLiveStatus();
  }

  @Public()
  @Get()
  async list(@Query('limit') limit?: string) {
    return this.sermonsService.findPublishedPublic(limit ? parseInt(limit, 10) : undefined);
  }

  @Public()
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.sermonsService.findByIdPublic(id);
  }
}
