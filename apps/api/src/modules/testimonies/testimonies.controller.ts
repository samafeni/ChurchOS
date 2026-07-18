import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TestimoniesService } from './testimonies.service';
import { CreateTestimonyDto } from './dto/create-testimony.dto';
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

  // Guest/public submission only for now — goes straight to the moderation
  // queue either way. The member-portal variant (pre-filled, personId
  // attached automatically) is Phase 10, reusing this same service method
  // from an authenticated controller action.
  @Public()
  @Post()
  async create(@Body() dto: CreateTestimonyDto) {
    return this.testimoniesService.create(dto);
  }
}
