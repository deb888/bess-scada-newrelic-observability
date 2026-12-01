import { Module } from '@nestjs/common';
import { MongoService } from './mongo.service';
import { ScadaService } from './scada.service';
import { ScadaController } from './scada.controller';

@Module({
  providers: [MongoService, ScadaService],
  controllers: [ScadaController],
  exports: [MongoService, ScadaService],
})
export class ScadaModule {}
