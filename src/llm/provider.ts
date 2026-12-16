export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
}

export interface LlmProvider {
  /** Human-readable identifier, e.g. "azure-openai:gpt-4o". */
  readonly id: string;
  chat(messages: ChatMessage[], opts?: ChatOptions): Promise<string>;
}
