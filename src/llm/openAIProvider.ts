import type { ChatMessage, ChatOptions, LlmProvider } from "./provider.js";

export interface OpenAIConfig {
  apiKey: string;
  model: string;
}

export class OpenAIProvider implements LlmProvider {
  readonly id: string;
  private clientPromise: Promise<any> | undefined;

  constructor(private readonly config: OpenAIConfig) {
    this.id = `openai:${config.model}`;
  }

  private async getClient(): Promise<any> {
    if (!this.clientPromise) {
      this.clientPromise = (async () => {
        const mod = await import("openai").catch(() => {
          throw new Error("`openai` is not installed. Run `npm install openai`.");
        });
        const OpenAICtor = (mod as any).default ?? (mod as any).OpenAI;
        return new OpenAICtor({ apiKey: this.config.apiKey });
      })();
    }
    return this.clientPromise;
  }

  async chat(messages: ChatMessage[], opts?: ChatOptions): Promise<string> {
    const client = await this.getClient();
    const resp = await client.chat.completions.create({
      model: this.config.model,
      messages,
      temperature: opts?.temperature ?? 0.7,
      max_tokens: opts?.maxTokens,
    });
    return resp.choices[0]?.message?.content ?? "";
  }
}
