// All configuration comes from the environment. Defaults are safe for
// local development; nothing here is a real secret.
export const config = {
  port: parseInt(process.env.PORT ?? '3000', 10),
  mongoUri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/bess_scada',
  duids: (process.env.BESS_DUIDS ?? 'BESS01,BESS02,BESS03,BESS04')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  feedDownMinutes: parseInt(process.env.FEED_DOWN_MINUTES ?? '10', 10),
  newRelicLicenseKey: process.env.NEW_RELIC_LICENSE_KEY ?? '',
  newRelicAccountId: process.env.NEW_RELIC_ACCOUNT_ID ?? '',
  newRelicApiKey: process.env.NEW_RELIC_API_KEY ?? '',
  newRelicAppName: process.env.NEW_RELIC_APP_NAME ?? 'bess-scada-observability',
  llmBaseUrl: process.env.LLM_BASE_URL ?? '',
  llmApiKey: process.env.LLM_API_KEY ?? '',
  llmModel: process.env.LLM_MODEL ?? 'gpt-4o-mini',
  awsIotEndpoint: process.env.AWS_IOT_ENDPOINT ?? '',
  awsIotClientId:
    process.env.AWS_IOT_CLIENT_ID ?? 'bess-scada-observability',
  awsIotTopic: process.env.AWS_IOT_TOPIC ?? 'bess/scada/+/reading',
  awsIotCertPath: process.env.AWS_IOT_CERT_PATH ?? '',
  awsIotKeyPath: process.env.AWS_IOT_KEY_PATH ?? '',
  awsIotCaPath: process.env.AWS_IOT_CA_PATH ?? '',
};
