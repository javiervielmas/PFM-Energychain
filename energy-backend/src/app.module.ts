import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';

import { BlockchainModule } from './blockchain/blockchain.module';
import { InstallationEntity } from './installations/installation.entity';
import { GenerationRecordEntity } from './generation/generation-record.entity';
import { GreenCertificateEntity } from './certificates/green-certificate.entity';
import { TradeOrderEntity } from './orders/trade-order.entity';
import { IndexerStateEntity } from './database/indexer-state.entity';

import { InstallationsController } from './installations/installations.controller';
import { CertificatesController } from './certificates/certificates.controller';
import { OrdersController } from './orders/orders.controller';

@Module({
  imports: [
    // Variables de entorno disponibles en toda la app
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),

    // Scheduler para crons (IoT simulator + indexer polling)
    ScheduleModule.forRoot(),

    // TypeORM con PostgreSQL
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.getOrThrow('DB_HOST'),
        port: parseInt(config.getOrThrow('DB_PORT')),
        username: config.getOrThrow('DB_USER'),
        password: config.getOrThrow('DB_PASSWORD'),
        database: config.getOrThrow('DB_NAME'),
        synchronize: config.get('DB_SYNCHRONIZE', 'false') === 'true',
        logging: config.get('DB_LOGGING', 'false') === 'true',
        migrations: [__dirname + '/migrations/*{.ts,.js}'],
        migrationsTableName: 'migrations',
        entities: [
          InstallationEntity,
          GenerationRecordEntity,
          GreenCertificateEntity,
          TradeOrderEntity,
          IndexerStateEntity,
        ],
      }),
    }),

    // Repositorios necesarios para los controllers
    TypeOrmModule.forFeature([
      InstallationEntity,
      GenerationRecordEntity,
      GreenCertificateEntity,
      TradeOrderEntity,
    ]),

    // Módulo blockchain (indexer + IoT + ethers)
    BlockchainModule,
  ],

  controllers: [
    InstallationsController,
    CertificatesController,
    OrdersController,
  ],
})
export class AppModule { }
