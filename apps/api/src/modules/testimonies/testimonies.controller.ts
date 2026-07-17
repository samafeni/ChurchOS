import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TestimoniesService } from './testimonies.service';

@ApiTags('Testimonies')
@Controller('testimonies')
export class TestimoniesController {
  constructor(private readonly testimoniesService: TestimoniesService) {}
}
