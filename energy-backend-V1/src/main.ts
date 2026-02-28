import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app    = await NestFactory.create(AppModule, { logger: ['log', 'warn', 'error'] });

  // Prefijo global de API
  app.setGlobalPrefix('api/v1');

  // Validación automática de DTOs
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));

  // CORS para el frontend React
  app.enableCors({ origin: ['http://localhost:5173', 'http://localhost:3001'] });

  // Swagger / OpenAPI
  const swaggerConfig = new DocumentBuilder()
    .setTitle('EnergyChain API')
    .setDescription('API REST para trazabilidad energética con blockchain — TFM 5')
    .setVersion('1.0')
    .addTag('installations', 'Instalaciones renovables')
    .addTag('certificates', 'Certificados verdes')
    .addTag('orders', 'Mercado P2P')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  logger.log(`🚀 EnergyChain backend running on http://localhost:${port}`);
  logger.log(`📖 Swagger docs:  http://localhost:${port}/api/docs`);
  logger.log(`🔗 Blockchain:    ${process.env.RPC_URL}`);
  logger.log(`📜 Contract:      ${process.env.CONTRACT_ADDRESS}`);
}

bootstrap();
