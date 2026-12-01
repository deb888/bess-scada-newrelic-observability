# AWS IoT MQTT ingestion

The primary ingest path: the plant publishes each SCADA reading to
**AWS IoT Core**, and this app subscribes and stores it in MongoDB.
`POST /scada/ingest` remains as the local fallback (see the README).

```
plant --MQTT (TLS, X.509)--> AWS IoT Core topic bess/scada/+/reading
  --> app subscribes --> MongoDB scada_readings
```

## Setup

1. **Create a Thing** in the AWS IoT console (or
   `aws iot create-thing --thing-name bess-scada-plant`) and create +
   download its certificate, private key, and the Amazon Root CA
   (`AmazonRootCA1.pem`).
2. **Attach an IoT policy** to the certificate allowing this client to
   connect and receive on the topic. Minimal policy (replace
   `<region>` and `<account-id>`):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "iot:Connect",
      "Resource": "arn:aws:iot:<region>:<account-id>:client/bess-scada-observability"
    },
    {
      "Effect": "Allow",
      "Action": ["iot:Subscribe", "iot:Receive"],
      "Resource": [
        "arn:aws:iot:<region>:<account-id>:topicfilter/bess/scada/+/reading",
        "arn:aws:iot:<region>:<account-id>:topic/bess/scada/*/reading"
      ]
    }
  ]
}
```

3. **Put the files** where the app can read them, e.g. under `certs/`
   (git-ignored, never commit private keys):
   - `certs/device-cert.pem.crt`
   - `certs/private.pem.key`
   - `certs/AmazonRootCA1.pem`
4. **Set the env vars** (see `.env.example`):

| Variable | Example |
| --- | --- |
| `AWS_IOT_ENDPOINT` | `a1b2c3d4e5f6g7-ats.iot.ap-southeast-2.amazonaws.com` |
| `AWS_IOT_CLIENT_ID` | `bess-scada-observability` |
| `AWS_IOT_TOPIC` | `bess/scada/+/reading` |
| `AWS_IOT_CERT_PATH` | `certs/device-cert.pem.crt` |
| `AWS_IOT_KEY_PATH` | `certs/private.pem.key` |
| `AWS_IOT_CA_PATH` | `certs/AmazonRootCA1.pem` |

The endpoint is the account's IoT data endpoint:
`aws iot describe-endpoint --endpoint-type iot:Data-ATS`.
If the endpoint or any cert path is missing, MQTT ingestion stays
disabled with a warning log and the app boots normally.

## Message format

Same JSON as the `POST /scada/ingest` body. The `duid` may be omitted
— it is taken from the topic segment (`bess/scada/<duid>/reading`):

```json
{"duid": "BESS01", "powerMw": -2.5, "socPct": 61, "status": "charging"}
```

## Test with a manual publish

With the app running, publish from any MQTT client (or the AWS CLI):

```bash
aws iot-data publish \
  --topic bess/scada/BESS01/reading \
  --payload '{"duid":"BESS01","powerMw":-2.5,"socPct":61,"status":"charging"}' \
  --region ap-southeast-2
```

Then check it landed:

```bash
curl localhost:3000/scada/latest/BESS01
```

The app logs each stored reading at debug level, reconnects
automatically if the connection drops, and ignores malformed
messages instead of crashing.
