import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrayerService } from './prayer.service';
import { CreatePrayerRequestDto } from './dto/create-prayer-request.dto';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Prayer')
@Controller('prayer')
export class PrayerController {
  constructor(private readonly prayerService: PrayerService) {}

  @Public()
  @Post('requests')
  async create(@Body() dto: CreatePrayerRequestDto) {
    return this.prayerService.create(dto);
  }
}
