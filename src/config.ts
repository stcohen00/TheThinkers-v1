/**
 * Centralized environment-driven configuration. Imported once at startup.
 */

function env(name: string, fallback?: string): string | undefined {
  const v = process.env[name];
  if (v === undefined || v === "") return fallback;
  return v;
}

function envRequired(name: string): string {
  const v = env(name);
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export type StorageDriver = "json" | "cosmos";
export type LlmProvider = "azure-openai" | "openai" | "stub";

export interface AppConfig {
  port: number;
  logLevel: string;
  auth: {
    /** Comma-separated bearer tokens accepted on /mcp. */
    apiKeys: string[];
    /** When true, /mcp is open. Intended for local dev only. */
    disabled: boolean;
  };
  storage: {
    driver: StorageDriver;
    jsonPath: string;
    cosmos?: {
      endpoint: string;
      database: string;
      container: string;
      key?: string;
    };
  };
  llm: {
    provider: LlmProvider;
    azureOpenAI?: {
      endpoint: string;
      deployment: string;
      apiVersion: string;
      apiKey?: string;
    };
    openAI?: {
      apiKey: string;
      model: string;
    };
  };
}

function buildConfig(): AppConfig {
  const driver = (env("STORAGE_DRIVER", "json") as StorageDriver) ?? "json";
  const provider =
    (env("LLM_PROVIDER", "azure-openai") as LlmProvider) ?? "azure-openai";

  const cfg: AppConfig = {
    port: Number(env("PORT", "8080")),
    logLevel: env("LOG_LEVEL", "info") ?? "info",
    auth: {
      apiKeys: (env("API_KEYS", "") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      disabled: (env("AUTH_DISABLED", "false") ?? "false").toLowerCase() === "true",
    },
    storage: {
      driver,
      jsonPath: env("JSON_STORE_PATH", "./data/thinkers.json")!,
      cosmos:
        driver === "cosmos"
          ? {
              endpoint: envRequired("COSMOS_ENDPOINT"),
              database: env("COSMOS_DATABASE", "thethinkers")!,
              container: env("COSMOS_CONTAINER", "thinkers")!,
              key: env("COSMOS_KEY"),
            }
          : undefined,
    },
    llm: {
      provider,
      azureOpenAI:
        provider === "azure-openai"
          ? {
              endpoint: envRequired("AZURE_OPENAI_ENDPOINT"),
              deployment: envRequired("AZURE_OPENAI_DEPLOYMENT"),
              apiVersion: env("AZURE_OPENAI_API_VERSION", "2024-10-21")!,
              apiKey: env("AZURE_OPENAI_API_KEY"),
            }
          : undefined,
      openAI:
        provider === "openai"
          ? {
              apiKey: envRequired("OPENAI_API_KEY"),
              model: env("OPENAI_MODEL", "gpt-4o-mini")!,
            }
          : undefined,
    },
  };
  return cfg;
}

export const config: AppConfig = buildConfig();
