import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TestimoniesService } from './testimonies.service';
import { CreateTestimonyDto } from './dto/create-testimony.dto';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';

@ApiTags('Testimonies')
@Controller('testimonies')
export class TestimoniesController {
  constructor(private readonly testimoniesService: TestimoniesService) {}

  @Public()
  @Get()
  async list(@Query('limit') limit?: string) {
    return this.testimoniesService.findFeaturedPublic(limit ? parseInt(limit, 10) : undefined);
  }

  @Get('me')
  async mine(@CurrentPerson() person: JwtPayload) {
    return this.testimoniesService.findMine(person.sub);
  }

  // Public for guests; attaches personId automatically when called from
  // the portal with a valid session — see JwtAuthGuard's optional-auth
  // behavior for @Public() routes.
  @Public()
  @Post()
  async create(@Body() dto: CreateTestimonyDto, @CurrentPerson() person: JwtPayload | undefined) {
    return this.testimoniesService.create(dto, person?.sub);
  }
}
