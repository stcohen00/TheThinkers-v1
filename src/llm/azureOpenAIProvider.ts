import type { ChatMessage, ChatOptions, LlmProvider } from "./provider.js";

export interface AzureOpenAIConfig {
  endpoint: string;
  deployment: string;
  apiVersion: string;
  apiKey?: string;
}

/**
 * Azure OpenAI provider via the official `openai` npm package's Azure helper.
 * The package is loaded lazily so dev installs without it still work.
 */
export class AzureOpenAIProvider implements LlmProvider {
  readonly id: string;
  private clientPromise: Promise<any> | undefined;

  constructor(private readonly config: AzureOpenAIConfig) {
    this.id = `azure-openai:${config.deployment}`;
  }

  private async getClient(): Promise<any> {
    if (!this.clientPromise) {
      this.clientPromise = (async () => {
        const mod = await import("openai").catch(() => {
          throw new Error("`openai` is not installed. Run `npm install openai`.");
        });
        const { AzureOpenAI } = mod as typeof import("openai");
        if (this.config.apiKey) {
          return new AzureOpenAI({
            endpoint: this.config.endpoint,
            apiKey: this.config.apiKey,
            apiVersion: this.config.apiVersion,
            deployment: this.config.deployment,
          });
        }
        const idMod = await import("@azure/identity").catch(() => {
          throw new Error(
            "@azure/identity is not installed. Run `npm install @azure/identity`.",
          );
        });
        const { DefaultAzureCredential, getBearerTokenProvider } =
          idMod as typeof import("@azure/identity");
        const tokenProvider = getBearerTokenProvider(
          new DefaultAzureCredential(),
          "https://cognitiveservices.azure.com/.default",
        );
        return new AzureOpenAI({
          endpoint: this.config.endpoint,
          azureADTokenProvider: tokenProvider,
          apiVersion: this.config.apiVersion,
          deployment: this.config.deployment,
        });
      })();
    }
    return this.clientPromise;
  }

  async chat(messages: ChatMessage[], opts?: ChatOptions): Promise<string> {
    const client = await this.getClient();
    const resp = await client.chat.completions.create({
      model: this.config.deployment,
      messages,
      temperature: opts?.temperature ?? 0.7,
      max_tokens: opts?.maxTokens,
    });
    return resp.choices[0]?.message?.content ?? "";
  }
}
