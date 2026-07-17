import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrayerService } from './prayer.service';

@ApiTags('Prayer')
@Controller('prayer')
export class PrayerController {
  constructor(private readonly prayerService: PrayerService) {}
}
