import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SermonsService } from './sermons.service';
import { YoutubeSyncService } from './youtube/youtube-sync.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { ReactToSermonDto, CommentOnSermonDto, SaveSermonProgressDto } from './dto/sermon-interactions.dto';
import { CreateSermonDto, UpdateSermonDto } from './dto/admin-sermon.dto';

function isAdmin(person?: JwtPayload): boolean {
  return !!person && (person.roles.includes('ADMIN') || person.roles.includes('SUPER_ADMIN'));
}

@ApiTags('Sermons')
@Controller('sermons')
export class SermonsController {
  constructor(
    private readonly sermonsService: SermonsService,
    private readonly youtube: YoutubeSyncService,
  ) {}

  // Static paths — must stay declared before GET /sermons/:id, or Nest's
  // routing would treat them as an :id.
  @Public()
  @Get('live-status')
  async liveStatus() {
    return this.sermonsService.getLiveStatus();
  }

  @Public()
  @Get()
  async list(@Query('limit') limit?: string, @CurrentPerson() person?: JwtPayload) {
    if (isAdmin(person)) return this.sermonsService.findAllAdmin();
    return this.sermonsService.findPublishedPublic(limit ? parseInt(limit, 10) : undefined);
  }

  // Pull the latest uploads from the church's YouTube channel now (it also
  // runs on its own every few hours).
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('youtube-sync')
  async youtubeSync() {
    return this.youtube.sync();
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post()
  async create(@Body() dto: CreateSermonDto) {
    return this.sermonsService.createAdmin(dto);
  }

  @Get('me/continue-watching')
  async continueWatching(@CurrentPerson() person: JwtPayload) {
    return this.sermonsService.findContinueWatching(person.sub);
  }

  @Get('me/favorites')
  async favorites(@CurrentPerson() person: JwtPayload) {
    return this.sermonsService.findFavorites(person.sub);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get('series')
  async listSeries() {
    return this.sermonsService.listSeries();
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('series')
  async createSeries(@Body('name') name: string, @Body('description') description?: string) {
    return this.sermonsService.createSeries(name, description);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Get('speakers')
  async listSpeakers() {
    return this.sermonsService.listSpeakers();
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post('speakers')
  async createSpeaker(@Body('name') name: string, @Body('bio') bio?: string) {
    return this.sermonsService.createSpeaker(name, bio);
  }

  @Public()
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.sermonsService.findByIdPublic(id);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateSermonDto) {
    return this.sermonsService.updateAdmin(id, dto);
  }

  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Post(':id/publish')
  async publish(@Param('id') id: string) {
    return this.sermonsService.publish(id);
  }

  @Public()
  @Get(':id/comments')
  async listComments(@Param('id') id: string) {
    return this.sermonsService.listComments(id);
  }

  @Post(':id/comments')
  async addComment(@Param('id') id: string, @Body() dto: CommentOnSermonDto, @CurrentPerson() person: JwtPayload) {
    return this.sermonsService.addComment(id, person.sub, dto.content);
  }

  @Post(':id/reactions')
  async react(@Param('id') id: string, @Body() dto: ReactToSermonDto, @CurrentPerson() person: JwtPayload) {
    return this.sermonsService.toggleReaction(id, person.sub, dto.type);
  }

  @Post(':id/favorite')
  async favorite(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.sermonsService.toggleFavorite(id, person.sub);
  }

  @Post(':id/download')
  async download(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.sermonsService.requestDownload(id, person.sub);
  }

  @Post(':id/progress')
  async saveProgress(@Param('id') id: string, @Body() dto: SaveSermonProgressDto, @CurrentPerson() person: JwtPayload) {
    return this.sermonsService.saveProgress(id, person.sub, dto.watchedSeconds);
  }
}
