import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SermonsService } from './sermons.service';

@ApiTags('Sermons')
@Controller('sermons')
export class SermonsController {
  constructor(private readonly sermonsService: SermonsService) {}
}
