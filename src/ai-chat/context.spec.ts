import { buildChatContext } from './context';

describe('buildChatContext', () => {
  it('summarises the latest reading', () => {
    const readings = [
      {
        duid: 'BESS01',
        timestamp: new Date('2026-12-02T05:55:00Z'),
        powerMw: -2.5,
        socPct: 61,
        status: 'charging',
      },
    ];
    const ctx = buildChatContext('BESS01', readings, [], []);
    expect(ctx.duid).toBe('BESS01');
    expect(ctx.summary).toContain('BESS01');
    expect(ctx.summary).toContain('61');
    expect(ctx.lastReadings).toHaveLength(1);
  });

  it('says clearly when there are no readings', () => {
    const ctx = buildChatContext('BESS04', [], [], []);
    expect(ctx.summary).toContain('No SCADA readings found for BESS04');
  });

  it('counts New Relic logs and feed-down events', () => {
    const ctx = buildChatContext(
      'BESS02',
      [],
      [{ message: 'ingest timeout' }],
      [{ duid: 'BESS02' }],
    );
    expect(ctx.summary).toContain('1 New Relic log entries found');
    expect(ctx.summary).toContain('1 BessScadaFeedDown events recorded');
  });
});
