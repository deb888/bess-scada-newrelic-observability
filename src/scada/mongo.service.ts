import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import mongoose, { Model } from 'mongoose';
import { config } from '../config';
import { ScadaReading, ScadaReadingSchema } from './scada-reading.schema';

/**
 * Connects to MongoDB on boot. A connection failure is logged and the app
 * keeps running without a database (ingest returns 503, the monitor and
 * the AI chat work from whatever data they can get). This is deliberate:
 * the app must not crash when Mongo is down, because that is exactly the
 * situation it is meant to help engineers recover from.
 */
@Injectable()
export class MongoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MongoService.name);
  private model: Model<ScadaReading> | null = null;

  async onModuleInit() {
    try {
      await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 5000,
      });
      this.model = mongoose.model<ScadaReading>(
        'ScadaReading',
        ScadaReadingSchema,
      );
      this.logger.log(`Connected to MongoDB at ${config.mongoUri}`);
    } catch (err) {
      this.logger.warn(
        `MongoDB unavailable (${(err as Error).message}). Running without a database; ingest will return 503.`,
      );
    }
  }

  async onModuleDestroy() {
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
    }
  }

  isConnected(): boolean {
    return mongoose.connection.readyState === 1 && this.model !== null;
  }

  getModel(): Model<ScadaReading> | null {
    return this.model;
  }
}
