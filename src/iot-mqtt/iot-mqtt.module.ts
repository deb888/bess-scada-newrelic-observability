import { Module } from '@nestjs/common';
import { ScadaModule } from '../scada/scada.module';
import { IotMqttService } from './iot-mqtt.service';

@Module({
  imports: [ScadaModule],
  providers: [IotMqttService],
})
export class IotMqttModule {}
