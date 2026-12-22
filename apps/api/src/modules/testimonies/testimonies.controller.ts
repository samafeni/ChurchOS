import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TestimonyStatus } from '@prisma/client';
import { TestimoniesService } from './testimonies.service';
import { CreateTestimonyDto, VideoUploadDto } from './dto/create-testimony.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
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

  // Which Sundays can be chosen to share live (and whether video upload is on).
  @Public()
  @Get('live-sundays')
  async liveSundays() {
    return this.testimoniesService.liveSundays();
  }

  // A one-off private link for the browser to upload a recorded video.
  @Public()
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @Post('video-upload')
  async videoUpload(@Body() dto: VideoUploadDto) {
    return this.testimoniesService.createVideoUpload(dto.mimeType);
  }

  @Get('me')
  async mine(@CurrentPerson() person: JwtPayload) {
    return this.testimoniesService.findMine(person.sub);
  }

  // Static path — must stay declared before POST /testimonies/:id/*, or
  // Nest's routing would treat "admin" as an :id.
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get('admin')
  async queue(@Query('status') status?: TestimonyStatus) {
    return this.testimoniesService.findAllAdmin(status);
  }

  // Public for guests; attaches personId automatically when called from
  // the portal with a valid session — see JwtAuthGuard's optional-auth
  // behavior for @Public() routes.
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  async create(@Body() dto: CreateTestimonyDto, @CurrentPerson() person: JwtPayload | undefined) {
    return this.testimoniesService.create(dto, person?.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get(':id/video')
  async video(@Param('id') id: string) {
    return this.testimoniesService.videoUrl(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/approve')
  async approve(@Param('id') id: string) {
    return this.testimoniesService.approve(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/feature')
  async feature(@Param('id') id: string) {
    return this.testimoniesService.feature(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/reject')
  async reject(@Param('id') id: string) {
    return this.testimoniesService.reject(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/request-resubmission')
  async requestResubmission(@Param('id') id: string) {
    return this.testimoniesService.requestResubmission(id);
  }
}
