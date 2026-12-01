import { IotMqttService, parseMqttReading } from './iot-mqtt.service';

describe('parseMqttReading', () => {
  const topic = 'bess/scada/BESS02/reading';
  const valid = {
    powerMw: -2.5,
    socPct: 61,
    status: 'charging',
    timestamp: '2026-12-02T06:00:00Z',
  };

  it('parses a valid payload with a duid', () => {
    const r = parseMqttReading(topic, JSON.stringify({ ...valid, duid: 'BESS01' }));
    expect(r).toEqual({
      duid: 'BESS01',
      timestamp: '2026-12-02T06:00:00Z',
      powerMw: -2.5,
      socPct: 61,
      status: 'charging',
    });
  });

  it('takes the duid from the topic when the payload has none', () => {
    const r = parseMqttReading(topic, JSON.stringify(valid));
    expect(r?.duid).toBe('BESS02');
  });

  it('prefers the payload duid over the topic duid', () => {
    const r = parseMqttReading(
      topic,
      JSON.stringify({ ...valid, duid: 'BESS03' }),
    );
    expect(r?.duid).toBe('BESS03');
  });

  it('returns null for invalid JSON', () => {
    expect(parseMqttReading(topic, 'not json{')).toBeNull();
  });

  it('returns null when required fields are missing', () => {
    expect(
      parseMqttReading(
        topic,
        JSON.stringify({ duid: 'BESS01', socPct: 61, status: 'charging' }),
      ),
    ).toBeNull();
    // No duid in the payload and none in the topic either.
    expect(parseMqttReading('bess/scada', JSON.stringify(valid))).toBeNull();
  });
});

describe('IotMqttService', () => {
  it('stays disabled without AWS IoT config', async () => {
    const scada = { ingest: jest.fn() };
    const service = new IotMqttService(scada as any);
    await expect(service.onModuleInit()).resolves.toBeUndefined();
    expect(service.connected).toBe(false);
  });

  it('stores a valid MQTT reading via ScadaService', async () => {
    const scada = { ingest: jest.fn().mockResolvedValue({}) };
    const service = new IotMqttService(scada as any);
    await (service as any).handleMessage(
      'bess/scada/BESS02/reading',
      Buffer.from(
        JSON.stringify({ powerMw: -2.5, socPct: 61, status: 'charging' }),
      ),
    );
    expect(scada.ingest).toHaveBeenCalledWith({
      duid: 'BESS02',
      timestamp: undefined,
      powerMw: -2.5,
      socPct: 61,
      status: 'charging',
    });
  });

  it('ignores invalid MQTT payloads without crashing', async () => {
    const scada = { ingest: jest.fn() };
    const service = new IotMqttService(scada as any);
    await expect(
      (service as any).handleMessage(
        'bess/scada/BESS01/reading',
        Buffer.from('garbage'),
      ),
    ).resolves.toBeUndefined();
    expect(scada.ingest).not.toHaveBeenCalled();
  });
});
