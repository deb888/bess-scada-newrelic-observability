import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ScadaModule } from './scada/scada.module';
import { IotMqttModule } from './iot-mqtt/iot-mqtt.module';
import { MonitorModule } from './monitor/monitor.module';
import { NewRelicModule } from './newrelic/newrelic.module';
import { AiChatModule } from './ai-chat/ai-chat.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ScadaModule,
    IotMqttModule,
    MonitorModule,
    NewRelicModule,
    AiChatModule,
    HealthModule,
  ],
})
export class AppModule {}
