import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { BlockchainService }    from './blockchain.service';
import { EventIndexerService }  from './event-indexer.service';
import { IotSimulatorService }  from './iot-simulator.service';

import { InstallationEntity }    from '../installations/installation.entity';
import { GenerationRecordEntity } from '../generation/generation-record.entity';
import { GreenCertificateEntity } from '../certificates/green-certificate.entity';
import { TradeOrderEntity }       from '../orders/trade-order.entity';
import { IndexerStateEntity }     from '../database/indexer-state.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InstallationEntity,
      GenerationRecordEntity,
      GreenCertificateEntity,
      TradeOrderEntity,
      IndexerStateEntity,
    ]),
  ],
  providers: [
    BlockchainService,
    EventIndexerService,
    IotSimulatorService,
  ],
  exports: [BlockchainService],
})
export class BlockchainModule {}
