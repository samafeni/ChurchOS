import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class TestimoniesService {
  constructor(private readonly prisma: PrismaService) {}
}
