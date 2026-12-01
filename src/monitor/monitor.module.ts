import { Module } from '@nestjs/common';
import { ScadaModule } from '../scada/scada.module';
import { NewRelicModule } from '../newrelic/newrelic.module';
import { MonitorService } from './monitor.service';

@Module({
  imports: [ScadaModule, NewRelicModule],
  providers: [MonitorService],
})
export class MonitorModule {}
