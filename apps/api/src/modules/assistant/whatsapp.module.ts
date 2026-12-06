import { Module } from '@nestjs/common';
import { WhatsAppService } from './whatsapp.service';

// Sending only, so other modules (appointments) can reply on WhatsApp
// without depending on the whole assistant.
@Module({ providers: [WhatsAppService], exports: [WhatsAppService] })
export class WhatsAppModule {}
