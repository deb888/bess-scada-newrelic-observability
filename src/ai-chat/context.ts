export interface ChatContext {
  duid: string;
  lastReadings: any[];
  newRelicLogs: any[];
  feedDownEvents: any[];
  summary: string;
}

/**
 * Pure context builder: combines the last MongoDB readings, recent New
 * Relic logs and feed-down events into one bundle plus a plain-language
 * summary. Kept pure (no I/O) so it is unit-testable, and so the
 * no-LLM path can still return something useful.
 */
export function buildChatContext(
  duid: string,
  lastReadings: any[],
  newRelicLogs: any[],
  feedDownEvents: any[],
): ChatContext {
  const last = lastReadings[0];
  const readingNote = last
    ? `Last SCADA reading for ${duid}: ${new Date(last.timestamp).toISOString()}, ${last.powerMw} MW, SoC ${last.socPct}%, status ${last.status}. ${lastReadings.length} recent readings available.`
    : `No SCADA readings found for ${duid} in MongoDB.`;
  const logNote =
    newRelicLogs.length > 0
      ? `${newRelicLogs.length} New Relic log entries found.`
      : 'No New Relic logs returned.';
  const eventNote =
    feedDownEvents.length > 0
      ? `${feedDownEvents.length} BessScadaFeedDown events recorded.`
      : 'No BessScadaFeedDown events recorded.';
  return {
    duid,
    lastReadings,
    newRelicLogs,
    feedDownEvents,
    summary: `${readingNote} ${logNote} ${eventNote}`,
  };
}
