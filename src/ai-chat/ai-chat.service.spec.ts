import { Test } from '@nestjs/testing';
import { AiChatService } from './ai-chat.service';
import { ScadaService } from '../scada/scada.service';
import { NewRelicService } from '../newrelic/newrelic.service';

describe('AiChatService (no LLM configured)', () => {
  it('returns the context bundle with a clear no-LLM message', async () => {
    const scada = { recentReadings: jest.fn().mockResolvedValue([]) };
    const newRelic = {
      queryLogs: jest.fn().mockResolvedValue([]),
      queryFeedDownEvents: jest.fn().mockResolvedValue([]),
    };
    const module = await Test.createTestingModule({
      providers: [
        AiChatService,
        { provide: ScadaService, useValue: scada },
        { provide: NewRelicService, useValue: newRelic },
      ],
    }).compile();

    const service = module.get(AiChatService);
    const result = await service.ask('BESS01', 'Why is the feed down?');

    expect(result.llmConfigured).toBe(false);
    expect(result.message).toContain('No LLM is configured');
    expect(result.context.summary).toContain(
      'No SCADA readings found for BESS01',
    );
    expect(scada.recentReadings).toHaveBeenCalledWith('BESS01', 20);
  });
});
