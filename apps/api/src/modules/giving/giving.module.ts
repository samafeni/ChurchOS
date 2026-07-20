import { Module } from '@nestjs/common';
import { GivingController } from './giving.controller';
import { GivingService } from './giving.service';
import { ParishesModule } from '../parishes/parishes.module';

@Module({
  imports: [ParishesModule],
  controllers: [GivingController],
  providers: [GivingService],
  exports: [GivingService],
})
export class GivingModule {}
