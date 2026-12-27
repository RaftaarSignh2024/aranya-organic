import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { map, Observable } from 'rxjs';

export const RESPONSE_MESSAGE_KEY = 'response_message';
export const ResponseMessage = (message: string) =>
  SetMetadata(RESPONSE_MESSAGE_KEY, message);

export interface ApiSuccessResponse<T> {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
}

@Injectable()
export class TransformResponseInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T> | T>
{
  constructor(private reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiSuccessResponse<T> | T> {
    const res = context.switchToHttp().getResponse<Response>();
    const contentType = String(res.getHeader('content-type') || '');

    // Do not wrap HTML responses such as printable GST invoices
    if (contentType.includes('text/html')) {
      return next.handle();
    }

    const customMessage = this.reflector.getAllAndOverride<string>(
      RESPONSE_MESSAGE_KEY,
      [context.getHandler(), context.getClass()],
    );

    return next.handle().pipe(
      map((data) => {
        if (typeof data === 'string' && data.trim().startsWith('<!DOCTYPE html')) {
          return data as unknown as T;
        }
        return {
          success: true,
          statusCode: res.statusCode || 200,
          message: customMessage || 'Request completed successfully.',
          data,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
