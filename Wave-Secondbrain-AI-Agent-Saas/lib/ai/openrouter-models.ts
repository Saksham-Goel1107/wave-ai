import "server-only";

import { AUTO_CHAT_MODEL_ID, type ChatModel } from "./models";

export async function getOpenRouterChatModels(): Promise<ChatModel[]> {
  return [
    {
      id: AUTO_CHAT_MODEL_ID,
      name: "Auto",
      description: "OpenRouter auto-router with optimized model routing",
    },
  ];
}

export function isAllowedOpenRouterChatModel(modelId: string): boolean {
  return modelId === AUTO_CHAT_MODEL_ID ||
         modelId === "default-model" ||
         modelId === "test-model-1" ||
         modelId.startsWith("test-model-");
}