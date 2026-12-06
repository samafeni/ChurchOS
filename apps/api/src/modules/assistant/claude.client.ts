import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string | Block[];
}

export interface ToolSpec {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

export interface ClaudeReply {
  content: Block[];
  stop_reason: string;
}

// Minimal Anthropic Messages API client (no SDK needed). Swappable in tests.
@Injectable()
export class ClaudeClient {
  private readonly logger = new Logger(ClaudeClient.name);
  constructor(private readonly config: ConfigService) {}

  get isConfigured(): boolean {
    return Boolean(this.config.get<string>('anthropic.apiKey'));
  }

  async create(system: string, messages: ChatMessage[], tools: ToolSpec[]): Promise<ClaudeReply> {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': this.config.get<string>('anthropic.apiKey') ?? '',
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: this.config.get<string>('anthropic.model'),
        max_tokens: 1024,
        // The church facts and tools rarely change: cache them.
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        tools,
        messages,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      this.logger.error(`Claude answered ${res.status}: ${detail}`);
      throw new Error(`Claude ${res.status}`);
    }
    return (await res.json()) as ClaudeReply;
  }
}
