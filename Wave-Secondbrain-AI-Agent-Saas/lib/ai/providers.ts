/* eslint-disable @typescript-eslint/no-explicit-any */
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { AUTO_CHAT_MODEL_ID } from "./models";

export const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

export const createOpenRouterChatModel = (modelId: string): any =>
  modelId === AUTO_CHAT_MODEL_ID
    ? (openrouter.chat(AUTO_CHAT_MODEL_ID, {
        plugins: [{ id: "auto-router", allowed_models: ["*:free"] }],
      }) as any)
    : (openrouter.chat(modelId) as any);
