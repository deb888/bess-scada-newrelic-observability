import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { ScadaService } from './scada.service';

@Controller('scada')
export class ScadaController {
  constructor(private readonly scada: ScadaService) {}

  /** Local/fallback ingest: a reading is POSTed here and stored as-is.
      The primary path is AWS IoT Core MQTT (see docs/aws-iot-mqtt.md). */
  @Post('ingest')
  async ingest(@Body() body: any) {
    if (
      !body?.duid ||
      typeof body.powerMw !== 'number' ||
      typeof body.socPct !== 'number' ||
      !body.status
    ) {
      throw new BadRequestException(
        'duid, powerMw, socPct and status are required',
      );
    }
    return this.scada.ingest(body);
  }

  @Get('latest/:duid')
  latest(@Param('duid') duid: string) {
    return this.scada.lastReading(duid);
  }
}
