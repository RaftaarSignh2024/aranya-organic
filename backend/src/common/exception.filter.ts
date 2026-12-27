import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Something went wrong on our end. Please try again.';
    let errorCode = 'INTERNAL_ERROR';
    let details: string[] | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'string') {
        message = body;
      } else if (body && typeof body === 'object') {
        const obj = body as Record<string, unknown>;
        if (Array.isArray(obj.message)) {
          details = obj.message.map(String);
          message = details[0] || 'Please check your input fields.';
          errorCode = 'VALIDATION_ERROR';
        } else if (typeof obj.message === 'string') {
          message = obj.message;
        }
      }

      if (statusCode === HttpStatus.UNAUTHORIZED) {
        errorCode = 'UNAUTHORIZED';
        if (message === 'Unauthorized') {
          message = 'Please sign in to continue.';
        }
      } else if (statusCode === HttpStatus.FORBIDDEN) {
        errorCode = 'FORBIDDEN';
        message = 'You do not have permission to access this resource.';
      } else if (statusCode === HttpStatus.NOT_FOUND) {
        errorCode = 'NOT_FOUND';
      } else if (statusCode === HttpStatus.CONFLICT) {
        errorCode = 'CONFLICT';
      } else if (
        statusCode === HttpStatus.BAD_REQUEST &&
        errorCode === 'INTERNAL_ERROR'
      ) {
        errorCode = 'BAD_REQUEST';
      }
    } else if (exception && typeof exception === 'object') {
      const err = exception as {
        name?: string;
        code?: number;
        message?: string;
      };
      if (err.name === 'CastError' || err.name === 'BSONError') {
        statusCode = HttpStatus.BAD_REQUEST;
        errorCode = 'INVALID_ID';
        message = 'The provided ID format is invalid.';
      } else if (err.code === 11000) {
        statusCode = HttpStatus.CONFLICT;
        errorCode = 'DUPLICATE_ENTRY';
        message = 'A record with this unique value already exists.';
      } else if (err.message) {
        message = err.message;
      }
    }

    res.status(statusCode).json({
      success: false,
      statusCode,
      message,
      errorCode,
      ...(details ? { details } : {}),
      path: req.originalUrl || req.url,
      timestamp: new Date().toISOString(),
    });
  }
}
