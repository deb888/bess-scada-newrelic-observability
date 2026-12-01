export interface FeedStatus {
  duid: string;
  down: boolean;
  minutesSinceLastReading: number | null;
  lastReadingAt: Date | null;
}

/**
 * Pure staleness rule: a DUID's feed is down when its newest reading is
 * at least `thresholdMinutes` old, or when it has never sent a reading.
 * `now` is a parameter so tests can pin the time.
 */
export function checkFeedStaleness(
  duid: string,
  lastReadingAt: Date | null,
  now: Date,
  thresholdMinutes: number,
): FeedStatus {
  if (!lastReadingAt) {
    return { duid, down: true, minutesSinceLastReading: null, lastReadingAt: null };
  }
  const minutes = (now.getTime() - lastReadingAt.getTime()) / 60000;
  return {
    duid,
    down: minutes >= thresholdMinutes,
    minutesSinceLastReading: Math.floor(minutes),
    lastReadingAt,
  };
}
