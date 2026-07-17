import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CommunicationsService } from './communications.service';

@ApiTags('Communications')
@Controller('communications')
export class CommunicationsController {
  constructor(private readonly communicationsService: CommunicationsService) {}
}
