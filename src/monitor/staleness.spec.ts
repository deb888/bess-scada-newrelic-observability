import { checkFeedStaleness } from './staleness';

describe('checkFeedStaleness', () => {
  const now = new Date('2026-12-02T06:00:00Z');

  it('is healthy when the last reading is 5 minutes old', () => {
    const s = checkFeedStaleness(
      'BESS01',
      new Date('2026-12-02T05:55:00Z'),
      now,
      10,
    );
    expect(s.down).toBe(false);
    expect(s.minutesSinceLastReading).toBe(5);
  });

  it('is healthy just before the threshold (9 min 59 s)', () => {
    const s = checkFeedStaleness(
      'BESS01',
      new Date('2026-12-02T05:50:01Z'),
      now,
      10,
    );
    expect(s.down).toBe(false);
  });

  it('is down when the last reading is exactly 10 minutes old', () => {
    const s = checkFeedStaleness(
      'BESS01',
      new Date('2026-12-02T05:50:00Z'),
      now,
      10,
    );
    expect(s.down).toBe(true);
    expect(s.minutesSinceLastReading).toBe(10);
  });

  it('is down when the last reading is 25 minutes old', () => {
    const s = checkFeedStaleness(
      'BESS02',
      new Date('2026-12-02T05:35:00Z'),
      now,
      10,
    );
    expect(s.down).toBe(true);
    expect(s.minutesSinceLastReading).toBe(25);
  });

  it('is down when there has never been a reading', () => {
    const s = checkFeedStaleness('BESS03', null, now, 10);
    expect(s.down).toBe(true);
    expect(s.minutesSinceLastReading).toBeNull();
    expect(s.lastReadingAt).toBeNull();
  });
});
