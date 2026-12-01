// The New Relic agent must be required before any other module, and only
// when a license key is set. Without a key the app runs without the agent.
if (process.env.NEW_RELIC_LICENSE_KEY) {
  require('newrelic');
}

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { config } from './config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(config.port);
  console.log(`BESS SCADA observability listening on port ${config.port}`);
}
bootstrap();
