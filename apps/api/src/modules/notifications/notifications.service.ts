import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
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

  async findMine(personId: string, unreadOnly?: boolean) {
    return this.prisma.notification.findMany({
      where: { personId, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markRead(id: string, personId: string) {
    const notification = await this.prisma.notification.findUnique({ where: { id } });
    if (!notification) throw new NotFoundException('Notification not found');
    if (notification.personId !== personId) throw new ForbiddenException('Not your notification');

    return this.prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
  }

  async getPreferences(personId: string) {
    const person = await this.prisma.person.findUniqueOrThrow({ where: { id: personId } });
    return person.notificationPreferences ?? {};
  }

  async updatePreferences(personId: string, preferences: Record<string, string[]>) {
    await this.prisma.person.update({ where: { id: personId }, data: { notificationPreferences: preferences } });
    return preferences;
  }
}
