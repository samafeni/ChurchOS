import { Global, Module } from '@nestjs/common';
import { DutiesController } from './duties.controller';
import { DutiesService } from './duties.service';

@Global()
@Module({ controllers: [DutiesController], providers: [DutiesService], exports: [DutiesService] })
export class DutiesModule {}
