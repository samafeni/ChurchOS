import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { DatabaseModule } from './database/database.module';
import configuration from './config/configuration';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';

import { AuthModule } from './modules/auth/auth.module';
import { PeopleModule } from './modules/people/people.module';
import { FamiliesModule } from './modules/families/families.module';
import { ParishesModule } from './modules/parishes/parishes.module';
import { MinistryTeamsModule } from './modules/ministry-teams/ministry-teams.module';
import { TrainingModule } from './modules/training/training.module';
import { SermonsModule } from './modules/sermons/sermons.module';
import { EventsModule } from './modules/events/events.module';
import { PrayerModule } from './modules/prayer/prayer.module';
import { TestimoniesModule } from './modules/testimonies/testimonies.module';
import { GivingModule } from './modules/giving/giving.module';
import { CertificatesModule } from './modules/certificates/certificates.module';
import { CommunicationsModule } from './modules/communications/communications.module';
import { ReferralsModule } from './modules/referrals/referrals.module';
import { FeedbackModule } from './modules/feedback/feedback.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    DatabaseModule,
    AuthModule,
    PeopleModule,
    FamiliesModule,
    ParishesModule,
    MinistryTeamsModule,
    TrainingModule,
    SermonsModule,
    EventsModule,
    PrayerModule,
    TestimoniesModule,
    GivingModule,
    CertificatesModule,
    CommunicationsModule,
    ReferralsModule,
    FeedbackModule,
    AppointmentsModule,
    NotificationsModule,
    ReportsModule,
    WebhooksModule,
  ],
  providers: [
    // Order matters: every request must pass JwtAuthGuard (or be @Public())
    // before RolesGuard evaluates @Roles() against it.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
