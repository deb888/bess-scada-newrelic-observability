import { Injectable, Logger } from '@nestjs/common';
import { config } from '../config';

/**
 * Talks to New Relic over HTTP. Two things:
 * 1. Events API — posts a BessScadaFeedDown custom event when a feed goes
 *    down (license key + account ID required).
 * 2. NerdGraph NRQL API — reads recent logs and feed-down events for a
 *    DUID, for the AI chat (user API key + account ID required).
 * Every call degrades to a logged warning / empty result when the keys
 * are not configured, so the app never depends on New Relic to run.
 */
@Injectable()
export class NewRelicService {
  private readonly logger = new Logger(NewRelicService.name);

  async sendFeedDownEvent(
    duid: string,
    minutesSinceLastReading: number | null,
    lastReadingAt: Date | null,
  ): Promise<void> {
    if (!config.newRelicLicenseKey || !config.newRelicAccountId) {
      this.logger.warn(
        'New Relic license key or account ID not configured; skipping BessScadaFeedDown event.',
      );
      return;
    }
    const event = {
      eventType: 'BessScadaFeedDown',
      duid,
      minutesSinceLastReading,
      lastReadingAt: lastReadingAt?.toISOString() ?? null,
      timestamp: Math.floor(Date.now() / 1000),
    };
    try {
      const res = await fetch(
        `https://insights-collector.newrelic.com/v1/accounts/${config.newRelicAccountId}/events`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Insert-Key': config.newRelicLicenseKey,
          },
          body: JSON.stringify([event]),
        },
      );
      if (!res.ok) {
        this.logger.error(
          `New Relic event insert failed: ${res.status} ${await res.text()}`,
        );
      } else {
        this.logger.log(`Sent BessScadaFeedDown event for ${duid}`);
      }
    } catch (err) {
      this.logger.error(
        `Failed to send New Relic event: ${(err as Error).message}`,
      );
    }
  }

  /** Recent log lines for a DUID (last hour, up to 50). */
  async queryLogs(duid: string, minutes = 60): Promise<any[]> {
    const nrql = `SELECT timestamp, message FROM Log WHERE duid = '${duid}' SINCE ${minutes} MINUTES AGO LIMIT 50`;
    return this.runNrql(nrql);
  }

  /** Recent BessScadaFeedDown events for a DUID (last 24h). */
  async queryFeedDownEvents(duid: string): Promise<any[]> {
    const nrql = `SELECT * FROM BessScadaFeedDown WHERE duid = '${duid}' SINCE 24 HOURS AGO LIMIT 20`;
    return this.runNrql(nrql);
  }

  private async runNrql(nrql: string): Promise<any[]> {
    if (!config.newRelicApiKey || !config.newRelicAccountId) {
      this.logger.warn(
        'New Relic API key or account ID not configured; skipping NRQL query.',
      );
      return [];
    }
    const query = `{ actor { account(id: ${config.newRelicAccountId}) { nrql(query: ${JSON.stringify(nrql)}) { results } } } }`;
    try {
      const res = await fetch('https://api.newrelic.com/graphql', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'API-Key': config.newRelicApiKey,
        },
        body: JSON.stringify({ query }),
      });
      const json: any = await res.json();
      if (json?.errors) {
        this.logger.error(`NRQL query error: ${JSON.stringify(json.errors)}`);
        return [];
      }
      return json?.data?.actor?.account?.nrql?.results ?? [];
    } catch (err) {
      this.logger.error(`NRQL query failed: ${(err as Error).message}`);
      return [];
    }
  }
}
