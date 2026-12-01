import { Module } from '@nestjs/common';
import { ScadaModule } from '../scada/scada.module';
import { HealthController } from './health.controller';

@Module({
  imports: [ScadaModule],
  controllers: [HealthController],
})
export class HealthModule {}
