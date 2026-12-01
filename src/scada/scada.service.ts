import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { MongoService } from './mongo.service';

export interface IngestReadingDto {
  duid: string;
  timestamp?: string;
  powerMw: number;
  socPct: number;
  status: string;
}

@Injectable()
export class ScadaService {
  constructor(private readonly mongo: MongoService) {}

  async ingest(dto: IngestReadingDto) {
    const model = this.mongo.getModel();
    if (!model) {
      throw new ServiceUnavailableException(
        'MongoDB is not connected; reading not stored',
      );
    }
    const doc = await model.create({
      duid: dto.duid,
      timestamp: dto.timestamp ? new Date(dto.timestamp) : new Date(),
      powerMw: dto.powerMw,
      socPct: dto.socPct,
      status: dto.status,
    });
    return {
      id: doc._id.toString(),
      duid: doc.duid,
      timestamp: doc.timestamp,
    };
  }

  async lastReading(duid: string) {
    const model = this.mongo.getModel();
    if (!model) return null;
    return model.findOne({ duid }).sort({ timestamp: -1 }).lean().exec();
  }

  async recentReadings(duid: string, limit = 20) {
    const model = this.mongo.getModel();
    if (!model) return [];
    return model.find({ duid }).sort({ timestamp: -1 }).limit(limit).lean().exec();
  }
}
