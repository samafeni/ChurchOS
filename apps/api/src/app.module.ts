import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { PhotoAccessInterceptor } from './common/interceptors/photo-access.interceptor';
import { PhotoStorageService } from './modules/people/photo-storage.service';
import { ThrottlerModule } from '@nestjs/throttler';
import { WriteThrottlerGuard } from './common/guards/write-throttler.guard';
import { DatabaseModule } from './database/database.module';
import { DailyModule } from './modules/daily/daily.module';
import { AddressModule } from './modules/address/address.module';
import { MailModule } from './modules/mail/mail.module';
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
import { AttendanceModule } from './modules/attendance/attendance.module';
import { QaModule } from './modules/qa/qa.module';
import { DutiesModule } from './modules/duties/duties.module';
import { ThanksgivingModule } from './modules/thanksgiving/thanksgiving.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { AssistantModule } from './modules/assistant/assistant.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { ReportsModule } from './modules/reports/reports.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    // Per-IP request limits. Sensitive routes (login, password reset, public
    // forms) tighten this further with @Throttle() on the handler.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    HealthModule,
    DatabaseModule,
    MailModule,
    AuthModule,
    PeopleModule,
    FamiliesModule,
    ParishesModule,
    MinistryTeamsModule,
    TrainingModule,
    SermonsModule,
    EventsModule,
    DailyModule,
    AddressModule,
    PrayerModule,
    TestimoniesModule,
    GivingModule,
    CertificatesModule,
    CommunicationsModule,
    ReferralsModule,
    FeedbackModule,
    AttendanceModule,
    QaModule,
    ThanksgivingModule,
    DutiesModule,
    AppointmentsModule,
    AssistantModule,
    NotificationsModule,
    ReportsModule,
    WebhooksModule,
  ],
  providers: [
    // Rate limiting runs first so floods are rejected before any auth work.
    { provide: APP_GUARD, useClass: WriteThrottlerGuard },
    // Order matters: every request must pass JwtAuthGuard (or be @Public())
    // before RolesGuard evaluates @Roles() against it.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // Profile photos: shown only to those allowed, never public.
    PhotoStorageService,
    { provide: APP_INTERCEPTOR, useClass: PhotoAccessInterceptor },
  ],
})
export class AppModule {}
