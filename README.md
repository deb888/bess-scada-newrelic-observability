# BESS SCADA New Relic Observability

NestJS + TypeScript + MongoDB app that watches SCADA feeds for 4 battery
energy storage systems (BESS), raises a New Relic alert when a feed goes
down, and gives L1/L2 engineers an AI chat to diagnose and recover fast.

## Flow

![Flow diagram](docs/flow-diagram.svg)

## Assumptions

- 4 BESS units. DUIDs come from `BESS_DUIDS` (comma-separated), default
  `BESS01,BESS02,BESS03,BESS04`.
- The SCADA plant feed delivers readings by POSTing to this app, which
  stores them in MongoDB collection `scada_readings`
  (`duid`, `timestamp`, `powerMw`, `socPct`, `status`). This app does not
  poll the plant; the feed pushes.
- **10-minute rule:** a DUID's feed is down when its newest reading is
  10+ minutes old (or it has never sent one). Threshold is
  `FEED_DOWN_MINUTES` (default 10).
- One alert per down episode: the monitor sends a single
  `BessScadaFeedDown` event when a feed crosses into "down" and stays
  quiet while it remains down. When the feed recovers, the episode clears
  so a later outage alerts again.
- New Relic alert policies are created in the New Relic UI from the NRQL
  in `docs/newrelic-alert.md`. The app itself does not create policies.
- The AI chat answers only from real context (MongoDB readings + New
  Relic logs/events). With no LLM configured it returns the context
  bundle and says so — it never invents a diagnosis.
- All secrets come from the environment. `.env.example` has placeholders
  only; no real keys anywhere in this repo.

## Architecture

```
src/
  main.ts            boots Nest; loads the New Relic agent only when NEW_RELIC_LICENSE_KEY is set
  config.ts          env parsing with safe defaults
  scada/             POST /scada/ingest (local fallback), GET /scada/latest/:duid, MongoDB connection
  iot-mqtt/          subscribes to AWS IoT Core MQTT, stores readings via ScadaService
  monitor/           1-minute cron; staleness rule (src/monitor/staleness.ts)
  newrelic/          Events API (BessScadaFeedDown) + NerdGraph NRQL queries
  ai-chat/           POST /ai-chat/ask, GET /ai-chat (static chat page)
  health/            GET /health
```

Data flow: the plant publishes readings to AWS IoT Core topic
`bess/scada/+/reading` → the app subscribes over MQTT (TLS, X.509
certs) and stores each reading in MongoDB `scada_readings` →
1-min cron checks newest reading per DUID → if stale ≥ 10 min,
`BessScadaFeedDown` event → New Relic Events API → NRQL alert condition
in New Relic fires → L1/L2 open `GET /ai-chat`, ask about the DUID →
app pulls last 20 readings + New Relic logs → LLM answers with the issue
and recovery steps. `POST /scada/ingest` is the local fallback for
ingesting a reading without AWS IoT (setup in `docs/aws-iot-mqtt.md`).

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `MONGO_URI` | `mongodb://localhost:27017/bess_scada` | MongoDB connection string |
| `BESS_DUIDS` | `BESS01,BESS02,BESS03,BESS04` | Comma-separated DUIDs to monitor |
| `FEED_DOWN_MINUTES` | `10` | Minutes without a reading before a feed is down |
| `NEW_RELIC_LICENSE_KEY` | _(none)_ | New Relic license key (agent + Events API) |
| `NEW_RELIC_ACCOUNT_ID` | _(none)_ | New Relic account ID |
| `NEW_RELIC_API_KEY` | _(none)_ | New Relic user API key (NerdGraph NRQL) |
| `NEW_RELIC_APP_NAME` | `bess-scada-observability` | App name in New Relic APM |
| `LLM_BASE_URL` | _(none)_ | OpenAI-compatible base URL, e.g. `https://api.openai.com/v1` |
| `LLM_API_KEY` | _(none)_ | LLM API key |
| `LLM_MODEL` | `gpt-4o-mini` | Chat model |
| `AWS_IOT_ENDPOINT` | _(none)_ | AWS IoT data endpoint, e.g. `<id>-ats.iot.<region>.amazonaws.com` |
| `AWS_IOT_CLIENT_ID` | `bess-scada-observability` | MQTT client ID (must match the IoT policy) |
| `AWS_IOT_TOPIC` | `bess/scada/+/reading` | Topic subscribed to; `+` is the DUID |
| `AWS_IOT_CERT_PATH` | _(none)_ | Path to the Thing's device certificate |
| `AWS_IOT_KEY_PATH` | _(none)_ | Path to the Thing's private key |
| `AWS_IOT_CA_PATH` | _(none)_ | Path to the Amazon Root CA certificate |

## Run

```bash
cp .env.example .env   # fill in your keys
npm install
npm run build
npm run start:prod     # or: npm run start:dev
```

Without MongoDB, New Relic or LLM keys the app still boots:
`GET /health` returns `{"status":"ok","mongo":"disconnected",...}`,
ingest returns 503, and `/ai-chat/ask` returns the context bundle with
a clear "No LLM is configured" message. MongoDB being down must never
crash the app — that is the failure the app exists to help recover from.

### Try it

```bash
# Health
curl localhost:3000/health

# Ingest a reading (the SCADA feed does this)
curl -X POST localhost:3000/scada/ingest -H 'Content-Type: application/json' \
  -d '{"duid":"BESS01","powerMw":-2.5,"socPct":61,"status":"charging"}'

# Latest reading for a DUID
curl localhost:3000/scada/latest/BESS01

# AI chat (browser page)
open http://localhost:3000/ai-chat

# AI chat (API)
curl -X POST localhost:3000/ai-chat/ask -H 'Content-Type: application/json' \
  -d '{"duid":"BESS01","question":"Why is the feed down and how do I recover it?"}'
```

## The 10-minute rule

Every minute the monitor reads the newest `scada_readings` document per
DUID and applies `checkFeedStaleness` (`src/monitor/staleness.ts`):

- newest reading < 10 min old → healthy
- newest reading ≥ 10 min old, or no reading ever → feed down

On a transition to down it logs a warning and POSTs one
`BessScadaFeedDown` event to the New Relic Events API with
`duid`, `minutesSinceLastReading` and `lastReadingAt`. Change the
threshold with `FEED_DOWN_MINUTES`.

## How the New Relic alert is raised

1. The monitor sends `BessScadaFeedDown` events to the New Relic
   Events API (`insights-collector.newrelic.com`) using
   `NEW_RELIC_LICENSE_KEY` and `NEW_RELIC_ACCOUNT_ID`.
2. In the New Relic UI, create an NRQL alert condition on that event
   (exact query and steps in `docs/newrelic-alert.md`):

```nrql
SELECT count(*) FROM BessScadaFeedDown FACET duid
```

3. When the condition fires, New Relic notifies your channel (email,
   Slack, PagerDuty, etc.) as configured in the policy.

## How L1/L2 use the AI chat

1. Open `http://<host>:3000/ai-chat`, pick the DUID and ask, e.g.
   *"Why is the BESS02 feed down and how do I recover it?"*
2. The app fetches the last 20 MongoDB readings for that DUID, the
   last hour of New Relic logs for it, and its `BessScadaFeedDown`
   events from the last 24h.
3. With an LLM configured, it answers with (a) what the issue is,
   based only on that context, and (b) ordered recovery steps. If the
   context is not enough to diagnose, it says so and lists what to
   check next.
4. With no LLM configured, the API still returns the full context
   bundle (`context.summary` plus the raw readings/logs/events) so an
   engineer can diagnose from the same page.

## Tests

```bash
npm test
```

Covers the staleness rule (healthy at 5 min, healthy just before the
threshold, down at exactly 10 min, down at 25 min, down with no
readings ever) and the AI chat context builder plus the no-LLM path.
