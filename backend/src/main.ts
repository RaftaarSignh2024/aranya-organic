import { ValidationPipe } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { json, urlencoded } from 'express';
import type { NextFunction, Request, Response } from 'express';
import * as http from 'http';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/exception.filter';
import { TransformResponseInterceptor } from './common/response.interceptor';

function createAdminFrontendProxy(frontendBaseUrl: string) {
  const target = new URL(frontendBaseUrl);

  return (req: Request, res: Response, next: NextFunction) => {
    const urlPath = req.originalUrl || req.url;
    // Let NestJS handle all /api/* routes directly on port 4000
    if (urlPath.startsWith('/api')) {
      return next();
    }

    // Proxy Admin UI (/admin*), /login*, Next.js assets (/_next*), and /images*
    const shouldProxy =
      urlPath === '/admin' ||
      urlPath.startsWith('/admin/') ||
      urlPath.startsWith('/admin?') ||
      urlPath.startsWith('/login') ||
      urlPath.startsWith('/_next') ||
      urlPath.startsWith('/images') ||
      urlPath === '/favicon.ico';

    if (!shouldProxy) {
      return next();
    }

    const proxyReq = http.request(
      {
        hostname: target.hostname,
        port: Number(target.port) || 3000,
        path: urlPath,
        method: req.method,
        headers: {
          ...req.headers,
          host: `${target.hostname}:${target.port || 3000}`,
          'x-admin-gateway': '4000',
        },
      },
      (proxyRes) => {
        res.status(proxyRes.statusCode || 200);
        for (const [k, v] of Object.entries(proxyRes.headers)) {
          if (v !== undefined) res.setHeader(k, v);
        }
        proxyRes.pipe(res);
      },
    );

    proxyReq.on('error', () => {
      if (!res.headersSent) {
        res.status(502).send('Admin UI upstream (Next.js) is not running on port 3000.');
      }
    });

    req.pipe(proxyReq);
  };
}

async function createApp() {
  const app = await NestFactory.create(AppModule);
  app.use(json({ limit: '5mb' }));
  app.use(urlencoded({ extended: true, limit: '5mb' }));

  // Proxy Admin UI & assets on port 4000 in local dev while keeping /api/* in NestJS
  if (!process.env.VERCEL) {
    const frontendUrl = process.env.FRONTEND_URL || 'http://127.0.0.1:3000';
    app.use(createAdminFrontendProxy(frontendUrl));
  }

  app.setGlobalPrefix('api');
  app.enableCors({
    origin: process.env.VERCEL
      ? true
      : [
          process.env.CORS_ORIGIN || 'http://localhost:3000',
          'http://localhost:4000',
        ],
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new TransformResponseInterceptor(app.get(Reflector)));
  app.useGlobalFilters(new GlobalExceptionFilter());

  try {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Aranya Organics — NestJS + MongoDB API')
      .setDescription(
        'Production-ready eCommerce & ERP API for Organic Products (Storefront, Checkout, Inventory, Orders, Sales, Suppliers, CRM, AI)',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const doc = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, doc, process.env.VERCEL ? {
      customCssUrl: 'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css',
      customJs: [
        'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js',
        'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-standalone-preset.js',
      ],
    } : undefined);
  } catch (err) {
    console.warn('Swagger setup skipped in serverless runtime:', err);
  }

  return app;
}

type ExpressHandler = (req: Request, res: Response) => unknown;

let cachedHandler: ExpressHandler | null = null;
let initPromise: Promise<ExpressHandler> | null = null;

async function getServerlessHandler(): Promise<ExpressHandler> {
  if (cachedHandler) return cachedHandler;
  if (!initPromise) {
    initPromise = createApp().then(async (app) => {
      await app.init();
      const instance = app.getHttpAdapter().getInstance() as ExpressHandler;
      cachedHandler = instance;
      return instance;
    });
  }
  return initPromise;
}

export default async function handler(req: Request, res: Response) {
  const server = await getServerlessHandler();
  return server(req, res);
}

if (!process.env.VERCEL) {
  createApp().then(async (app) => {
    const port = process.env.PORT || 4000;
    await app.listen(port);
    console.log(`Aranya NestJS + MongoDB API & Admin Gateway running on http://localhost:${port}`);
    console.log(`Swagger Docs available at http://localhost:${port}/api/docs`);
  });
}
