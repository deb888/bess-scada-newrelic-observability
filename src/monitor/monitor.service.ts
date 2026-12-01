import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { config } from '../config';
import { ScadaService } from '../scada/scada.service';
import { NewRelicService } from '../newrelic/newrelic.service';
import { checkFeedStaleness } from './staleness';

/**
 * Checks every DUID once a minute. When a feed crosses into "down" it
 * sends one BessScadaFeedDown event to New Relic; it does not repeat the
 * event every minute while the feed stays down (downSet tracks the open
 * episode). When the feed recovers, the episode clears so a future
 * outage alerts again.
 */
@Injectable()
export class MonitorService {
  private readonly logger = new Logger(MonitorService.name);
  private downSet = new Set<string>();

  constructor(
    private readonly scada: ScadaService,
    private readonly newRelic: NewRelicService,
  ) {}

  @Cron('*/1 * * * *')
  async checkFeeds() {
    for (const duid of config.duids) {
      const last = await this.scada.lastReading(duid);
      const status = checkFeedStaleness(
        duid,
        last?.timestamp ?? null,
        new Date(),
        config.feedDownMinutes,
      );
      if (status.down && !this.downSet.has(duid)) {
        this.downSet.add(duid);
        this.logger.warn(
          `SCADA feed down for ${duid}: last reading ${
            status.lastReadingAt?.toISOString() ?? 'never'
          } (${status.minutesSinceLastReading ?? 'n/a'} min ago)`,
        );
        await this.newRelic.sendFeedDownEvent(
          duid,
          status.minutesSinceLastReading,
          status.lastReadingAt,
        );
      } else if (!status.down && this.downSet.has(duid)) {
        this.downSet.delete(duid);
        this.logger.log(`SCADA feed recovered for ${duid}`);
      }
    }
  }
}
