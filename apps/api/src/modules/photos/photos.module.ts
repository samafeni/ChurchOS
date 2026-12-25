import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PhotoAccessInterceptor } from './photo-access.interceptor';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';

@Module({
  controllers: [PhotosController],
  providers: [PhotosService, { provide: APP_INTERCEPTOR, useClass: PhotoAccessInterceptor }],
})
export class PhotosModule {}
