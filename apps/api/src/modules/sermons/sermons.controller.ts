import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SermonsService } from './sermons.service';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { ReactToSermonDto, CommentOnSermonDto, SaveSermonProgressDto } from './dto/sermon-interactions.dto';

@ApiTags('Sermons')
@Controller('sermons')
export class SermonsController {
  constructor(private readonly sermonsService: SermonsService) {}

  // Static paths — must stay declared before GET /sermons/:id, or Nest's
  // routing would treat them as an :id.
  @Public()
  @Get('live-status')
  async liveStatus() {
    return this.sermonsService.getLiveStatus();
  }

  @Public()
  @Get()
  async list(@Query('limit') limit?: string) {
    return this.sermonsService.findPublishedPublic(limit ? parseInt(limit, 10) : undefined);
  }

  @Get('me/continue-watching')
  async continueWatching(@CurrentPerson() person: JwtPayload) {
    return this.sermonsService.findContinueWatching(person.sub);
  }

  @Get('me/favorites')
  async favorites(@CurrentPerson() person: JwtPayload) {
    return this.sermonsService.findFavorites(person.sub);
  }

  @Public()
  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.sermonsService.findByIdPublic(id);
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
