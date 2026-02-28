import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { BlockchainService } from './blockchain.service';

/**
 * Simula un sensor IoT que lee la producción solar y la registra on-chain.
 * Usa una curva senoidal para imitar la producción diurna de una planta solar.
 */
@Injectable()
export class IotSimulatorService implements OnModuleInit {
  private readonly logger = new Logger(IotSimulatorService.name);
  private installationId: number;
  private intervalSeconds: number;

  constructor(
    private readonly blockchain: BlockchainService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit() {
    this.installationId  = parseInt(this.config.get('IOT_INSTALLATION_ID', '1'));
    this.intervalSeconds = parseInt(this.config.get('IOT_INTERVAL_SECONDS', '60'));
    this.logger.log(
      `IoT Simulator ready — installation #${this.installationId}, interval: ${this.intervalSeconds}s`,
    );
  }

  /**
   * Cron que se ejecuta cada minuto.
   * En producción, configura el intervalo según IOT_INTERVAL_SECONDS.
   */
  @Cron('* * * * *')
  async recordSolarGeneration() {
    try {
      const kwh         = this.calculateSolarOutput();
      const temperature = this.generateTemperature();
      const weather     = this.getWeatherCondition();

      if (kwh === 0) {
        this.logger.debug('Night time — no solar generation');
        return;
      }

      this.logger.log(`IoT → Sending ${kwh} kWh (${weather}, ${temperature / 10}°C)`);

      const tx = await this.blockchain.contract.recordGeneration(
        this.installationId,
        kwh,
        temperature,
        weather,
      );

      const receipt = await tx.wait();
      this.logger.log(`✓ Generation recorded — tx: ${receipt.hash} (block #${receipt.blockNumber})`);
    } catch (err) {
      this.logger.error('IoT recording failed', err instanceof Error ? err.message : err);
    }
  }

  /**
   * Calcula la producción solar basada en la hora del día.
   * Curva senoidal: nula de noche, pico al mediodía.
   * Retorna kWh enteros (Solidity no acepta decimales).
   */
  private calculateSolarOutput(): number {
    const hour = new Date().getHours();
    const minute = new Date().getMinutes();
    const timeDecimal = hour + minute / 60;

    // Sin luz solar entre las 20:00 y las 06:00
    if (timeDecimal < 6 || timeDecimal >= 20) return 0;

    const normalizedTime = (timeDecimal - 6) / 14; // 0..1 entre 6h y 20h
    const solarCurve     = Math.sin(normalizedTime * Math.PI);

    // Capacidad máxima 50 kW, eficiencia ~90%, ruido aleatorio ±15%
    const maxCapacity = 50;
    const noise       = 0.85 + Math.random() * 0.3;
    const rawKwh      = solarCurve * maxCapacity * noise;

    return Math.max(0, Math.round(rawKwh));
  }

  /** Temperatura simulada en décimas de grado (ej: 225 = 22.5°C) */
  private generateTemperature(): number {
    const hour   = new Date().getHours();
    // Ciclo diario: mínimo de noche, máximo a las 15h
    const base   = 15 + 12 * Math.sin(((hour - 6) / 24) * Math.PI);
    const noiseC = (Math.random() - 0.5) * 4;
    return Math.round((base + noiseC) * 10);
  }

  private getWeatherCondition(): string {
    const conditions = ['Soleado', 'Parcialmente nublado', 'Nublado', 'Soleado', 'Soleado'];
    return conditions[Math.floor(Math.random() * conditions.length)];
  }
}
