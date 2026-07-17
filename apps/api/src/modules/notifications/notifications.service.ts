import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Stubbed until Phase 13 (Automation) wires this through the `webhooks`
  // module to n8n → SMTP, per ADR-008. Never log the token/link itself —
  // only that a send was queued — so this stub can't leak a live reset
  // credential into log storage once real sending replaces it.
  async queuePasswordResetEmail(email: string): Promise<void> {
    this.logger.log(`Password reset email queued for ${email} (stub — Phase 13 wires real delivery)`);
  }
}
