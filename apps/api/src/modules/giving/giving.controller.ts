import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { GivingService } from './giving.service';

@ApiTags('Giving')
@Controller('giving')
export class GivingController {
  constructor(private readonly givingService: GivingService) {}
}
