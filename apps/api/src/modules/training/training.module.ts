import { Module } from '@nestjs/common';
import { TrainingController } from './training.controller';
import { TrainingService } from './training.service';
import { ParishesModule } from '../parishes/parishes.module';
import { CertificatesModule } from '../certificates/certificates.module';

@Module({
  imports: [ParishesModule, CertificatesModule],
  controllers: [TrainingController],
  providers: [TrainingService],
  exports: [TrainingService],
})
export class TrainingModule {}
