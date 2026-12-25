import { Body, Controller, Delete, Get, NotFoundException, Param, Put, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentPerson } from '../../common/decorators/current-person.decorator';
import { JwtPayload } from '../auth/jwt-payload.interface';
import { PhotosService } from './photos.service';

@ApiTags('Photos')
@Controller('photos')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  // The photo itself, through a signed link that expires (images can't send
  // a sign-in token). Never indexed or kept in shared caches.
  @Public()
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  @Get(':file')
  async show(@Param('file') file: string, @Query('e') e: string | undefined, @Query('s') s: string | undefined, @Res() res: Response) {
    const data = await this.photos.find(file, e, s);
    if (!data) throw new NotFoundException();
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', `private, max-age=${Math.max(0, Math.floor((Number(e) - Date.now()) / 1000))}`);
    res.setHeader('X-Robots-Tag', 'noindex, noimageindex');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(data);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Put('me')
  async setMine(@Body() body: { image?: string }, @CurrentPerson() person: JwtPayload) {
    return this.photos.setMine(person.sub, body?.image);
  }

  @Delete('me')
  async removeMine(@CurrentPerson() person: JwtPayload) {
    return this.photos.remove(person.sub);
  }

  // Admins can take down an unsuitable photo.
  @Roles('ADMIN', 'MINISTER_IN_CHARGE', 'SUPER_ADMIN')
  @Delete('person/:id')
  async removeFor(@Param('id') id: string, @CurrentPerson() person: JwtPayload) {
    return this.photos.remove(id, person.sub);
  }
}
