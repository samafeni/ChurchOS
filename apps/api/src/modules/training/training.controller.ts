import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TrainingService } from './training.service';

@ApiTags('Training')
@Controller('training')
export class TrainingController {
  constructor(private readonly trainingService: TrainingService) {}
}
