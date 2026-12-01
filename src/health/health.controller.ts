import { Controller, Get } from '@nestjs/common';
import { MongoService } from '../scada/mongo.service';

@Controller('health')
export class HealthController {
  constructor(private readonly mongo: MongoService) {}

  @Get()
  status() {
    return {
      status: 'ok',
      mongo: this.mongo.isConnected() ? 'connected' : 'disconnected',
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}
