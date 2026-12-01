import { Injectable, Logger } from '@nestjs/common';
import { config } from '../config';
import { ScadaService } from '../scada/scada.service';
import { NewRelicService } from '../newrelic/newrelic.service';
import { buildChatContext } from './context';

/**
 * Answers an engineer's question about a DUID. It gathers real context
 * (last 20 MongoDB readings + recent New Relic logs + feed-down events)
 * and, when an LLM is configured, asks an OpenAI-compatible chat
 * completions endpoint to explain the issue and the recovery steps.
 * When no LLM is configured it returns the context bundle with a plain
 * summary and says so clearly — it never invents a diagnosis.
 */
@Injectable()
export class AiChatService {
  private readonly logger = new Logger(AiChatService.name);

  constructor(
    private readonly scada: ScadaService,
    private readonly newRelic: NewRelicService,
  ) {}

  async ask(duid: string, question: string) {
    const [readings, logs, events] = await Promise.all([
      this.scada.recentReadings(duid, 20),
      this.newRelic.queryLogs(duid),
      this.newRelic.queryFeedDownEvents(duid),
    ]);
    const context = buildChatContext(duid, readings, logs, events);

    if (!config.llmApiKey || !config.llmBaseUrl) {
      return {
        duid,
        question,
        llmConfigured: false,
        message:
          'No LLM is configured (set LLM_BASE_URL and LLM_API_KEY). No diagnosis was generated.',
        context,
      };
    }

    const prompt =
      `You are an assistant helping L1/L2 engineers recover a battery storage (BESS) SCADA feed quickly. ` +
      `DUID: ${duid}. Question: ${question}\n\nContext:\n${JSON.stringify(context, null, 2)}\n\n` +
      `Answer in two parts: 1) What is the issue (or what is most likely, based only on the context above). ` +
      `2) Concrete recovery steps, in order. If the context is not enough to diagnose, say so and list exactly what to check next. ` +
      `Do not invent readings, timestamps or log lines that are not in the context.`;

    try {
      const res = await fetch(
        `${config.llmBaseUrl.replace(/\/$/, '')}/chat/completions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.llmApiKey}`,
          },
          body: JSON.stringify({
            model: config.llmModel,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.2,
          }),
        },
      );
      if (!res.ok) {
        this.logger.error(`LLM call failed: HTTP ${res.status}`);
        return {
          duid,
          question,
          llmConfigured: true,
          error: `LLM request failed with HTTP ${res.status}`,
          context,
        };
      }
      const json: any = await res.json();
      return {
        duid,
        question,
        llmConfigured: true,
        answer: json?.choices?.[0]?.message?.content ?? '',
        context,
      };
    } catch (err) {
      this.logger.error(`LLM call error: ${(err as Error).message}`);
      return {
        duid,
        question,
        llmConfigured: true,
        error: (err as Error).message,
        context,
      };
    }
  }
}
