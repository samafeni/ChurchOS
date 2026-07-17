import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { NotificationsModule } from '../notifications/notifications.module';
import { ParishesModule } from '../parishes/parishes.module';

@Module({
  imports: [
    PassportModule,
    // No default secret/expiry here — every sign/verify call in AuthService
    // passes its own secret and TTL explicitly (access, 2FA-pending, and
    // password-reset tokens all need different lifetimes).
    JwtModule.register({}),
    NotificationsModule,
    ParishesModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
