import { Module } from '@nestjs/common';
import { ScadaModule } from '../scada/scada.module';
import { NewRelicModule } from '../newrelic/newrelic.module';
import { AiChatService } from './ai-chat.service';
import { AiChatController } from './ai-chat.controller';

@Module({
  imports: [ScadaModule, NewRelicModule],
  providers: [AiChatService],
  controllers: [AiChatController],
})
export class AiChatModule {}
