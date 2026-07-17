import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TestimoniesService } from './testimonies.service';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Testimonies')
@Controller('testimonies')
export class TestimoniesController {
  constructor(private readonly testimoniesService: TestimoniesService) {}

  @Public()
  @Get()
  async list(@Query('limit') limit?: string) {
    return this.testimoniesService.findFeaturedPublic(limit ? parseInt(limit, 10) : undefined);
  }
}
