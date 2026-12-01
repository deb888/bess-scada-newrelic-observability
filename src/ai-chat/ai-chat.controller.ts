import { Body, Controller, Get, Post, Res } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Response } from 'express';
import { AiChatService } from './ai-chat.service';

@Controller('ai-chat')
export class AiChatController {
  constructor(private readonly aiChat: AiChatService) {}

  /** Tiny chat page for L1/L2 engineers. */
  @Get()
  page(@Res() res: Response) {
    res
      .type('text/html')
      .send(readFileSync(join(__dirname, 'chat.html'), 'utf8'));
  }

  @Post('ask')
  ask(@Body() body: { duid: string; question: string }) {
    if (!body?.duid || !body?.question) {
      return { error: 'duid and question are required' };
    }
    return this.aiChat.ask(body.duid, body.question);
  }
}
