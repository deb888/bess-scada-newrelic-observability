'use strict';

/**
 * New Relic agent configuration. All values come from the environment;
 * no real keys are stored in this file. The agent is only loaded by
 * main.ts when NEW_RELIC_LICENSE_KEY is set.
 */
exports.config = {
  app_name: [process.env.NEW_RELIC_APP_NAME || 'bess-scada-observability'],
  license_key: process.env.NEW_RELIC_LICENSE_KEY || '',
  logging: {
    level: 'info',
  },
};
