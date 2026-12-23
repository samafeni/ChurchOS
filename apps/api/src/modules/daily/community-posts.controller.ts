import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../../common/decorators/public.decorator';
import { CommunityRemindersService } from './community-reminders.service';

// The link the community admins get on WhatsApp: it opens WhatsApp with the
// ready-made post filled in, to send to the church community.
@Controller('community-posts')
export class CommunityPostsController {
  constructor(private readonly reminders: CommunityRemindersService) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get(':id')
  async open(@Param('id') id: string, @Res() res: Response) {
    const text = await this.reminders.findPost(id);
    if (!text) throw new NotFoundException('This post has expired.');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.redirect(302, `https://wa.me/?text=${encodeURIComponent(text)}`);
  }
}
