import { Module } from '@nestjs/common';
import { FamiliesController } from './families.controller';
import { FamiliesService } from './families.service';
import { FamilyRegistrationService } from './family-registration.service';
import { ParishesModule } from '../parishes/parishes.module';

@Module({
  imports: [ParishesModule],
  controllers: [FamiliesController],
  providers: [FamiliesService, FamilyRegistrationService],
  exports: [FamiliesService, FamilyRegistrationService],
})
export class FamiliesModule {}
