import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { alertBus } from '../alerts/alert-bus';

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
      const path = (req.url ?? '').split('?')[0];
      this.logger.error(`${req.method} ${path} -> ${statusCode}`, exception instanceof Error ? exception.stack : String(exception));
      // Same problem on any record counts once: ids are replaced with :id.
      const route = `${req.method} ${path.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id').replace(/\/\d+(?=\/|$)/g, '/:id')}`;
      const kind = exception instanceof Error ? exception.name : 'Error';
      alertBus.raise(`5xx ${route}`, `Server error on ${route}`, `The server could not complete a request (${statusCode} ${kind}). Details are in the API container logs.`);
    }

    res.status(statusCode).json({
      statusCode,
      message,
      error: isHttp ? exception.name : 'InternalServerError',
    });
  }
}
