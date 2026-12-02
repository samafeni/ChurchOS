import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';

// Shapes every error response to match components.schemas.Error in
// docs/api/openapi.yaml — { statusCode, message, error } — regardless of
// which module threw it.
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    const isHttp = exception instanceof HttpException;
    const statusCode = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const response = isHttp ? exception.getResponse() : undefined;

    const message =
      typeof response === 'object' && response && 'message' in response
        ? (response as { message: string | string[] }).message
        : isHttp
          ? exception.message
          : 'Internal server error';

    // Unexpected failures were swallowed silently; log them so they show in
    // the container logs (no request bodies, so no passwords or personal data).
    if (statusCode >= 500) {
      const req = ctx.getRequest<{ method?: string; url?: string }>();
      this.logger.error(`${req.method} ${req.url?.split('?')[0]} -> ${statusCode}`, exception instanceof Error ? exception.stack : String(exception));
    }

    res.status(statusCode).json({
      statusCode,
      message,
      error: isHttp ? exception.name : 'InternalServerError',
    });
  }
}
