import { readFileSync } from 'fs';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import * as mqtt from 'mqtt';
import { config } from '../config';
import { IngestReadingDto, ScadaService } from '../scada/scada.service';

/**
 * Parses one MQTT message into a reading. The payload is the same JSON
 * shape as the POST /scada/ingest body; when it has no `duid`, the DUID
 * is taken from the topic segment (`bess/scada/<duid>/reading`).
 * Returns null for invalid JSON or a payload missing the required fields.
 */
export function parseMqttReading(
  topic: string,
  payload: Buffer | string,
): IngestReadingDto | null {
  let data: any;
  try {
    data = JSON.parse(payload.toString());
  } catch {
    return null;
  }
  const duid = data?.duid ?? topic.split('/')[2];
  if (
    !duid ||
    typeof data?.powerMw !== 'number' ||
    typeof data?.socPct !== 'number' ||
    !data?.status
  ) {
    return null;
  }
  return {
    duid,
    timestamp: data.timestamp,
    powerMw: data.powerMw,
    socPct: data.socPct,
    status: data.status,
  };
}

/**
 * Subscribes to the plant's SCADA readings on AWS IoT Core (MQTT over
 * TLS, X.509 client cert auth) and stores each one in MongoDB via
 * ScadaService. Disabled when the endpoint or cert paths are not
 * configured — the app still boots and POST /scada/ingest keeps working
 * as the local fallback.
 */
@Injectable()
export class IotMqttService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IotMqttService.name);
  private client: mqtt.MqttClient | null = null;

  constructor(private readonly scada: ScadaService) {}

  get connected(): boolean {
    return this.client?.connected ?? false;
  }

  async onModuleInit() {
    if (
      !config.awsIotEndpoint ||
      !config.awsIotCertPath ||
      !config.awsIotKeyPath ||
      !config.awsIotCaPath
    ) {
      this.logger.warn(
        'AWS IoT MQTT ingestion disabled: set AWS_IOT_ENDPOINT, AWS_IOT_CERT_PATH, AWS_IOT_KEY_PATH and AWS_IOT_CA_PATH to enable it. POST /scada/ingest remains the fallback.',
      );
      return;
    }
    try {
      this.client = mqtt.connect(
        `mqtts://${config.awsIotEndpoint}:8883`,
        {
          clientId: config.awsIotClientId,
          cert: readFileSync(config.awsIotCertPath),
          key: readFileSync(config.awsIotKeyPath),
          ca: readFileSync(config.awsIotCaPath),
          protocol: 'mqtts',
          reconnectPeriod: 5000,
          clean: true,
        },
      );
    } catch (err) {
      this.logger.error(
        `AWS IoT MQTT disabled: could not read cert files (${(err as Error).message})`,
      );
      return;
    }
    this.client.on('connect', () => {
      this.logger.log(
        `Connected to AWS IoT Core at ${config.awsIotEndpoint}`,
      );
      this.client!.subscribe(config.awsIotTopic, (err) => {
        if (err) {
          this.logger.error(
            `Failed to subscribe to ${config.awsIotTopic}: ${err.message}`,
          );
        } else {
          this.logger.log(`Subscribed to ${config.awsIotTopic}`);
        }
      });
    });
    this.client.on('reconnect', () =>
      this.logger.log('Reconnecting to AWS IoT Core...'),
    );
    this.client.on('error', (err) =>
      this.logger.error(`AWS IoT MQTT error: ${err.message}`),
    );
    this.client.on('message', (topic, payload) =>
      void this.handleMessage(topic, payload),
    );
  }

  async onModuleDestroy() {
    if (this.client) {
      this.client.end(true);
      this.client = null;
    }
  }

  private async handleMessage(topic: string, payload: Buffer) {
    const reading = parseMqttReading(topic, payload);
    if (!reading) {
      this.logger.warn(`Ignored invalid MQTT reading on ${topic}`);
      return;
    }
    try {
      await this.scada.ingest(reading);
      this.logger.debug(`Stored MQTT reading for ${reading.duid}`);
    } catch (err) {
      this.logger.warn(
        `Could not store MQTT reading for ${reading.duid}: ${(err as Error).message}`,
      );
    }
  }
}
