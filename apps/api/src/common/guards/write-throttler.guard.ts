import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

// Rate-limits writes (POST/PATCH/PUT/DELETE) per client IP. Reads are left
// alone because the website's server-side rendering calls the API from a
// single internal address, and throttling those would throttle every visitor.
@Injectable()
export class WriteThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    const method: string = context.switchToHttp().getRequest().method;
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
    return super.shouldSkip(context);
  }
}
