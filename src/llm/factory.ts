import { config } from "../config.js";
import { AzureOpenAIProvider } from "./azureOpenAIProvider.js";
import { OpenAIProvider } from "./openAIProvider.js";
import type { LlmProvider } from "./provider.js";
import { StubLlmProvider } from "./stubProvider.js";

export function createLlmProvider(): LlmProvider {
  switch (config.llm.provider) {
    case "azure-openai":
      if (!config.llm.azureOpenAI) {
        throw new Error("LLM_PROVIDER=azure-openai requires AZURE_OPENAI_* env vars");
      }
      return new AzureOpenAIProvider(config.llm.azureOpenAI);
    case "openai":
      if (!config.llm.openAI) {
        throw new Error("LLM_PROVIDER=openai requires OPENAI_* env vars");
      }
      return new OpenAIProvider(config.llm.openAI);
    case "stub":
      return new StubLlmProvider();
    default:
      throw new Error(`Unknown LLM provider: ${config.llm.provider as string}`);
  }
}
