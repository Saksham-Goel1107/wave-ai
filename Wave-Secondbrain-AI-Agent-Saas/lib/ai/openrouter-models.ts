import "server-only";

import { AUTO_CHAT_MODEL_ID, type ChatModel } from "./models";

type OpenRouterModelListResponse = {
  data?: Array<{
    id?: string;
    name?: string;
    description?: string;
    architecture?: {
      input_modalities?: string[];
      output_modalities?: string[];
    };
    top_provider?: {
      is_moderated?: boolean;
    };
  }>;
};

const MODELS_ENDPOINT = "https://openrouter.ai/api/v1/models";
const MODEL_CACHE_TTL_MS = 10 * 60 * 1000;

let cachedModels: ChatModel[] | null = null;
let cachedAt = 0;

export async function getOpenRouterChatModels(): Promise<ChatModel[]> {
  if (cachedModels && Date.now() - cachedAt < MODEL_CACHE_TTL_MS) {
    return cachedModels;
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    cachedModels = [
      {
        id: AUTO_CHAT_MODEL_ID,
        name: "Auto",
        description: "OpenRouter auto-router with free model routing",
      },
    ];
    cachedAt = Date.now();
    return cachedModels;
  }

  try {
    const response = await fetch(MODELS_ENDPOINT, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(
        `Failed to fetch OpenRouter models: HTTP ${response.status}`,
      );
    }

    const payload = (await response.json()) as OpenRouterModelListResponse;
    const freeModels = (payload.data ?? [])
      .filter(
        (model) => typeof model.id === "string" && model.id.endsWith(":free"),
      )
      .map((model) => {
        const id = model.id as string;
        return {
          id,
          name: model.name?.trim() || id,
          description: model.description?.trim() || "OpenRouter free model",
        } satisfies ChatModel;
      })
      .sort((left, right) => left.name.localeCompare(right.name));

    cachedModels = [
      {
        id: AUTO_CHAT_MODEL_ID,
        name: "Auto",
        description: "OpenRouter auto-router with free model routing",
      },
      ...freeModels,
    ];
    cachedAt = Date.now();
  } catch {
    cachedModels = [
      {
        id: AUTO_CHAT_MODEL_ID,
        name: "Auto",
        description: "OpenRouter auto-router with free model routing",
      },
    ];
    cachedAt = Date.now();
  }

  return cachedModels;
}

export function isAllowedOpenRouterChatModel(modelId: string): boolean {
  return modelId === AUTO_CHAT_MODEL_ID || modelId.endsWith(":free");
}