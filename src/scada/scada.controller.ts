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

  /** The SCADA plant feed POSTs one reading here; it is stored as-is. */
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
