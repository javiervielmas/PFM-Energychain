import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers } from 'ethers';
import { RENEWABLE_ENERGY_ABI } from './abi';

@Injectable()
export class BlockchainService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BlockchainService.name);

  private _provider: ethers.JsonRpcProvider;
  private _contract: ethers.Contract;
  private _signer: ethers.Wallet;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const rpcUrl          = this.config.getOrThrow<string>('RPC_URL');
    const contractAddress = this.config.getOrThrow<string>('CONTRACT_ADDRESS');
    const privateKey      = this.config.getOrThrow<string>('RELAYER_PRIVATE_KEY');

    this._provider = new ethers.JsonRpcProvider(rpcUrl);
    this._signer   = new ethers.Wallet(privateKey, this._provider);
    this._contract = new ethers.Contract(contractAddress, RENEWABLE_ENERGY_ABI, this._signer);

    // Verificar conectividad
    try {
      const network     = await this._provider.getNetwork();
      const blockNumber = await this._provider.getBlockNumber();
      this.logger.log(`Connected to network: ${network.name} (chainId=${network.chainId})`);
      this.logger.log(`Current block: #${blockNumber}`);
      this.logger.log(`Contract: ${contractAddress}`);
      this.logger.log(`Relayer:  ${this._signer.address}`);
    } catch (err) {
      this.logger.error('Failed to connect to blockchain node', err);
      throw err;
    }
  }

  async onModuleDestroy() {
    this._provider.destroy();
    this.logger.log('Provider disconnected');
  }

  get provider(): ethers.JsonRpcProvider {
    return this._provider;
  }

  get contract(): ethers.Contract {
    return this._contract;
  }

  get signer(): ethers.Wallet {
    return this._signer;
  }

  async getCurrentBlock(): Promise<number> {
    return this._provider.getBlockNumber();
  }

  async getBlock(blockNumber: number): Promise<ethers.Block | null> {
    return this._provider.getBlock(blockNumber);
  }
}
