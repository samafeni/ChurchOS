import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ParishesService } from './parishes.service';

@ApiTags('Parishes')
@Controller('parishes')
export class ParishesController {
  constructor(private readonly parishesService: ParishesService) {}
}
