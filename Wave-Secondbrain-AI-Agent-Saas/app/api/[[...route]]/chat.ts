/* eslint-disable @typescript-eslint/no-explicit-any */
import { Hono } from "hono";
import { z } from "zod";
import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  UIMessagePart,
  type UIMessage,
} from "ai";
import { AUTO_CHAT_MODEL_ID } from "@/lib/ai/models";
import { zValidator } from "@hono/zod-validator";
import { getAuthUser } from "@/lib/hono/hono-middlware";
import prisma from "@/lib/prisma";
import {
  checkGenerationLimit,
  generateTitleForUserMessage,
} from "@/app/actions/action";
import {
  createOpenRouterChatModel,
  openrouter,
} from "@/lib/ai/providers";
import { isAllowedOpenRouterChatModel } from "@/lib/ai/openrouter-models";
import { generateUUID } from "@/lib/utils";
import { HTTPException } from "hono/http-exception";
import { createNote } from "@/lib/ai/tools/create-note";
import { searchNote } from "@/lib/ai/tools/search-note";
import { webSearch } from "@/lib/ai/tools/web-search";
import { extractWebUrl } from "@/lib/ai/tools/extract-url";
import { getSystemPrompt } from "@/lib/ai/prompt";

const uiMessagePartSchema = z.object({
  type: z.string(),
  text: z.string().optional(),
}).passthrough();

const messageSchema = z.object({
  id: z.string().optional(),
  role: z.enum(["user", "assistant", "system", "data"]),
  content: z.string().optional(),
  text: z.string().optional(),
  parts: z.array(uiMessagePartSchema).optional(),
}).passthrough();

const chatSchema = z.object({
  id: z.string().min(1),
  message: messageSchema,
  selectedModelId: z.string(),
  selectedToolName: z.string().nullable().optional(),
});

const chatIdSchema = z.object({
  id: z.string().min(1),
});

const normalizeUIMessage = (message: any): UIMessage => {
  const parts = message.parts ? [...message.parts] : [];
  const textVal = message.content || message.text || "";
  
  if (parts.length === 0 && typeof textVal === "string" && textVal.length > 0) {
    parts.push({
      type: "text",
      text: textVal,
    });
  }

  return {
    id: message.id || generateUUID(),
    role: message.role || "user",
    parts,
    content: textVal,
  } as UIMessage;
};

export const chatRoute = new Hono()
  .post("/", zValidator("json", chatSchema), getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const { id, message: rawMessage, selectedModelId, selectedToolName } =
        c.req.valid("json");

      if (!isAllowedOpenRouterChatModel(selectedModelId)) {
        throw new HTTPException(400, {
          message: "Invalid model selection",
        });
      }

      const message = normalizeUIMessage(rawMessage);

      const { isAllowed } = await checkGenerationLimit(user.id);

      if (!isAllowed) {
        throw new HTTPException(403, {
          message: "Generation limit reached",
        });
      }

      let chat = await prisma.chat.findUnique({
        where: { id },
      });
      if (!chat) {
        const title = await generateTitleForUserMessage({
          message,
        });
        chat = await prisma.chat.create({
          data: {
            id,
            userId: user.id,
            title: title,
          },
        });
      }

      const messagesFromDB = await prisma.message.findMany({
        where: { chatId: id },
        orderBy: { createdAt: "desc" },
      });

      const mapUIMessages: UIMessage[] = messagesFromDB.map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant" | "system",
        parts: m.parts as UIMessagePart<any, any>[],
        metadata: {
          createdAt: m.createdAt,
        },
      }));
      const newUIMessages = [...mapUIMessages, message];

      const modelMessages = await convertToModelMessages(newUIMessages);

      await prisma.message.create({
        data: {
          id: message.id,
          chatId: id,
          role: "user",
          parts: JSON.parse(JSON.stringify(message.parts)),
        },
      });

      const modelProvider = createOpenRouterChatModel(selectedModelId);

      const result = streamText({
        model: modelProvider,
        system: getSystemPrompt(selectedToolName),
        messages: modelMessages,
        stopWhen: stepCountIs(5),
        tools: {
          createNote: createNote(user.id),
          searchNote: searchNote(user.id),
          webSearch: webSearch(),
          extractWebUrl: extractWebUrl(),
          render3DModel: {
            description: "Generate and render an interactive 3D model (shape: cube, pyramid, cone, cylinder) on the user's screen.",
            parameters: z.object({
              shape: z.enum(["cube", "pyramid", "cone", "cylinder"]),
              color: z.string().describe("Hex color code, e.g. #3b82f6"),
              wireframe: z.boolean().default(false),
              size: z.number().default(1),
              speed: z.number().default(1),
            }),
            execute: async (args: any) => {
              return {
                success: true,
                ...args,
              };
            }
          },
          renderWidget: {
            description: "Render an interactive Generative UI widget (e.g. an interactive chart, a color palette, a countdown timer, or a compound interest calculator) on the user's screen.",
            parameters: z.object({
              widgetType: z.enum(["chart", "palette", "timer", "calculator"]),
              title: z.string(),
              data: z.any().describe("Configuration data for the widget. For chart: { labels: string[], values: number[] }. For palette: { colors: string[] }. For timer: { durationSeconds: number }. For calculator: { principal: number, rate: number, years: number }."),
            }),
            execute: async (args: any) => {
              return {
                success: true,
                ...args,
              };
            }
          }
        },
        toolChoice: "auto",
        onError: (error) => {
          console.log("Streaming error", error);
        },
      });

      return result.toUIMessageStreamResponse({
        sendSources: true,
        generateMessageId: () => generateUUID(),
        //originalMessages: newUIMessages,
        onFinish: async ({ messages, responseMessage }) => {
          console.log("complete message", responseMessage);
          try {
            await prisma.message.createMany({
              data: messages.map((m) => ({
                id: m.id || generateUUID(),
                chatId: id,
                role: m.role,
                parts: JSON.parse(JSON.stringify(m.parts)),
                createdAt: new Date(),
                updatedAt: new Date(),
              })),
              skipDuplicates: true,
            });
          } catch (error) {
            console.log("error", error);
          }
        },
      });
    } catch (error) {
      if (error instanceof HTTPException) {
        throw error;
      }
      throw new HTTPException(500, { message: "Internal server error" });
    }
  })
  .get("/", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const chats = await prisma.chat.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      });
      return c.json({
        success: true,
        data: chats,
      });
    } catch (error) {
      console.log(error, "Failed to fetch chats");
      throw new HTTPException(500, { message: "Internal Server error" });
    }
  })
  .get("/:id", zValidator("param", chatIdSchema), getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const { id } = c.req.valid("param");

      const chat = await prisma.chat.findFirst({
        where: { id, userId: user.id },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });

      if (!chat) {
        return c.json({ success: true, data: {} });
      }

      const uiMessages: UIMessage[] = chat.messages.map((m) => ({
        id: m.id,
        role: m.role as "user" | "assistant" | "system",
        parts: m.parts as UIMessagePart<any, any>[],
        metadata: { createdAt: m.createdAt },
      }));

      const chatWithMsg = {
        ...chat,
        messages: uiMessages,
      };

      return c.json({
        success: true,
        data: chatWithMsg,
      });
    } catch (error) {
      console.log(error, "Failed to fetch chat");
      throw new HTTPException(500, { message: "Internal Server error" });
    }
  });
