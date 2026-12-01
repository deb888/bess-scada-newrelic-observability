# New Relic alert for BESS SCADA feed-down

The app sends a `BessScadaFeedDown` custom event to the New Relic Events
API whenever a BESS feed goes down (no new SCADA reading for
`FEED_DOWN_MINUTES`, default 10). This app does **not** create alert
policies itself — create the alert condition once in the New Relic UI,
using the NRQL below.

## Event fields

| Field | Example | Meaning |
| --- | --- | --- |
| `eventType` | `BessScadaFeedDown` | Custom event type |
| `duid` | `BESS02` | Battery unit that stopped sending |
| `minutesSinceLastReading` | `14` | How stale the newest reading was (`null` if it never sent one) |
| `lastReadingAt` | `2026-12-02T05:40:00.000Z` | Timestamp of the newest reading (`null` if none) |
| `timestamp` | epoch seconds | When the event was sent |

## NRQL alert condition (paste into New Relic)

Create an NRQL alert condition in **Alerts → Alert conditions → New
alert condition → NRQL**, with this query:

```nrql
SELECT count(*) FROM BessScadaFeedDown FACET duid
```

Suggested settings:

- **Threshold:** static, above `0`, evaluated over a **5-minute**
  sliding window. Any event means a feed is down.
- **Violation time limit:** leave at the default (closes when no events
  arrive for the window).
- **Notification:** attach the policy to your L1/L2 channel (email,
  Slack, PagerDuty). The notification includes the `duid` facet, so
  engineers know which battery to look at.
- **Name the condition** e.g. `BESS SCADA feed down (10 min staleness)`.

## Checking events by hand

In New Relic Query Builder (or the NerdGraph API):

```nrql
SELECT * FROM BessScadaFeedDown SINCE 24 HOURS AGO
```

```nrql
SELECT count(*) FROM BessScadaFeedDown FACET duid SINCE 7 DAYS AGO
```

## Prerequisites

- `NEW_RELIC_LICENSE_KEY` and `NEW_RELIC_ACCOUNT_ID` set in the app,
  so events reach the account the alert condition watches.
- The monitor's `BESS_DUIDS` list matches the DUIDs the alert
  condition should cover (the `FACET duid` splits one condition per
  battery, so adding a DUID needs no alert change).
