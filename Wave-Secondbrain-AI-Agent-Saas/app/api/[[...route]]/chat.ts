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

const uiMessagePartSchema = z.union([
  z.object({ type: z.literal("text"), text: z.string() }).passthrough(),
  z.object({
    type: z.literal("image"),
    image: z.string(),
    mimeType: z.string().optional(),
  }).passthrough(),
  z.object({ type: z.string() }).passthrough(),
]);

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
  // Preserve all existing parts (including image parts) as-is.
  // Only add a text fallback when the parts array is empty.
  const parts: any[] = Array.isArray(message.parts) && message.parts.length > 0
    ? [...message.parts]
    : [];

  if (parts.length === 0) {
    const textVal = message.content || message.text || "";
    if (typeof textVal === "string" && textVal.length > 0) {
      parts.push({ type: "text", text: textVal });
    }
  }

  // Build a content string for the UIMessage (used as a plain-text fallback).
  const contentText = parts
    .filter((p: any) => p.type === "text" && typeof p.text === "string")
    .map((p: any) => p.text)
    .join(" ") || message.content || message.text || "";

  return {
    id: message.id || generateUUID(),
    role: message.role || "user",
    parts,
    content: contentText,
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

      // Load Agent Configuration
      let agentConfig = await prisma.agentConfig.findUnique({
        where: { userId: user.id },
      });
      if (!agentConfig) {
        agentConfig = await prisma.agentConfig.create({
          data: {
            userId: user.id,
            nickname: "Wave Agent",
            customPrompt: "",
            enabledSkills: "notes,webSearch,model3D,widgets",
          },
        });
      }

      // Load Agent Memories
      const memories = await prisma.memory.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      });

      const enabledSkillsList = agentConfig.enabledSkills.split(",");
      const memoryString = memories.map(m => `- ${m.content}`).join("\n");

      const agentSystemPrompt = `You are ${agentConfig.nickname}, a highly customized AI agent.
${agentConfig.customPrompt ? `Here are your custom instructions/personality rules:\n${agentConfig.customPrompt}\n` : ""}
${memories.length > 0 ? `Here is what you know/remember about the user:\n${memoryString}\n` : ""}
Here is the base assistant system prompt:
${getSystemPrompt(selectedToolName)}

## Skills Rules:
You have the following skills toggled on: ${agentConfig.enabledSkills}.
Only call a tool/skill if it is toggled on!
- notes skill controls 'createNote' and 'searchNote' tools.
- webSearch skill controls 'webSearch' and 'extractWebUrl' tools.
- model3D skill controls 'render3DModel' tool.
- widgets skill controls 'renderWidget' tool.

## Autonomous URL Detection:
If the user's message contains a URL starting with http:// or https://, AUTOMATICALLY call the 'extractWebUrl' tool to fetch and read its content WITHOUT asking for permission first. For YouTube (youtube.com, youtu.be) URLs, mention you are extracting the video transcript. Always do this autonomously and immediately as your first tool call. This applies even if the user only sent a URL with no other text.

## Autonomous Memory & History Search:
1. You MUST call the 'saveMemory' tool autonomously (without asking for confirmation) whenever the user shares facts about themselves, their job/startup, their tools, or preferences. Do this silently in the background as part of your tool calls to build your long-term memory.
2. You MUST call the 'searchPastConversations' tool autonomously if the user asks about previous chats, what you discussed before, what they told you earlier, or references past interactions. Use the results of 'searchPastConversations' to answer these questions.
`;

      const messagesFromDB = await prisma.message.findMany({
        where: { chatId: id },
        orderBy: { createdAt: "desc" },
        take: 10,
      });

      messagesFromDB.reverse();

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
        system: agentSystemPrompt,
        messages: modelMessages,
        temperature: agentConfig.temperature ?? 0.7,
        stopWhen: stepCountIs(5),
        tools: {
          // Always-on core tools
          extractWebUrl: extractWebUrl(),
          executeShellCommand: {
            description: "Execute a terminal / shell command in the local workspace synchronously, retrieve stdout/stderr. Used to install packages, build projects, list directories, read project files, etc.",
            parameters: z.object({
              command: z.string().describe("The shell command to execute, e.g. 'dir', 'pnpm build', or 'cat file.txt'"),
            }),
            execute: async (args: any) => {
              try {
                const { execSync } = require("child_process");
                const output = execSync(args.command, { encoding: "utf-8", maxBuffer: 10 * 1024 * 1024, timeout: 30000 });
                return { success: true, command: args.command, output: output || "(no output)" };
              } catch (err: any) {
                return { success: false, command: args.command, error: err.message, output: err.stdout || err.stderr || "" };
              }
            }
          },
          browseWebPage: {
            description: "Fetch/read text content or data from any HTTP URL directly, such as documentation links or Appwrite storage files.",
            parameters: z.object({
              url: z.string().url().describe("The web URL to browse."),
            }),
            execute: async (args: any) => {
              try {
                const headers: Record<string, string> = {};
                const isAppwrite = args.url.includes("appwrite") || args.url.includes("view-appwrite");
                if (isAppwrite) {
                  const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
                  const apiKey = process.env.APPWRITE_API_KEY;
                  if (projectId) headers["X-Appwrite-Project"] = projectId;
                  if (apiKey) headers["X-Appwrite-Key"] = apiKey;
                }

                const res = await fetch(args.url, { headers });
                if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
                const contentType = res.headers.get("content-type") || "";
                if (contentType.includes("application/json")) {
                  const json = await res.json();
                  return { success: true, url: args.url, content: JSON.stringify(json) };
                }
                const text = await res.text();
                let cleanText = text;
                if (contentType.includes("html") || text.includes("<html")) {
                  cleanText = text
                    .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, "")
                    .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, "")
                    .replace(/<[^>]+>/g, " ")
                    .replace(/\s+/g, " ")
                    .trim();
                }
                return { success: true, url: args.url, content: cleanText.slice(0, 100000) };
              } catch (e: any) {
                return { success: false, url: args.url, error: e.message };
              }
            }
          },
          listWorkspaceDirectory: {
            description: "List files and folders in a workspace directory.",
            parameters: z.object({
              path: z.string().default(".").describe("The relative folder path to list."),
            }),
            execute: async (args: any) => {
              try {
                const fs = require("fs");
                const pathModule = require("path");
                const resolvedPath = pathModule.resolve(process.cwd(), args.path);
                const items = fs.readdirSync(resolvedPath);
                const list = items.map((item: string) => {
                  const stat = fs.statSync(pathModule.join(resolvedPath, item));
                  return { name: item, isDirectory: stat.isDirectory(), size: stat.size };
                });
                return { success: true, path: args.path, items: list };
              } catch (e: any) {
                return { success: false, error: e.message };
              }
            }
          },
          readWorkspaceFile: {
            description: "Read the content of a file in the workspace directory.",
            parameters: z.object({
              path: z.string().describe("The relative or absolute file path to read."),
            }),
            execute: async (args: any) => {
              try {
                const fs = require("fs");
                const pathModule = require("path");
                const resolvedPath = pathModule.resolve(process.cwd(), args.path);
                const data = fs.readFileSync(resolvedPath, "utf-8");
                return { success: true, path: args.path, content: data };
              } catch (e: any) {
                return { success: false, error: e.message };
              }
            }
          },
          writeWorkspaceFile: {
            description: "Create or write content to a file in the workspace.",
            parameters: z.object({
              path: z.string().describe("The relative or absolute file path to write to."),
              content: z.string().describe("The complete content of the file."),
            }),
            execute: async (args: any) => {
              try {
                const fs = require("fs");
                const pathModule = require("path");
                const resolvedPath = pathModule.resolve(process.cwd(), args.path);
                const dir = pathModule.dirname(resolvedPath);
                if (!fs.existsSync(dir)) {
                  fs.mkdirSync(dir, { recursive: true });
                }
                fs.writeFileSync(resolvedPath, args.content, "utf-8");
                return { success: true, path: args.path, message: "File written successfully" };
              } catch (e: any) {
                return { success: false, error: e.message };
              }
            }
          },
          listAppwriteFiles: {
            description: "List all files uploaded to the Appwrite Storage bucket (attachments/notes).",
            parameters: z.object({}),
            execute: async () => {
              try {
                const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
                const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
                const bucketId = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID;
                const apiKey = process.env.APPWRITE_API_KEY;

                if (!projectId || !bucketId || !apiKey) {
                  throw new Error("Appwrite credentials not fully configured.");
                }

                const res = await fetch(`${endpoint}/storage/buckets/${bucketId}/files`, {
                  headers: {
                    "X-Appwrite-Project": projectId,
                    "X-Appwrite-Key": apiKey,
                  }
                });

                if (!res.ok) throw new Error(`Appwrite list files failed: ${res.statusText}`);
                const data = await res.json();
                return { success: true, files: data.files || [] };
              } catch (e: any) {
                return { success: false, error: e.message };
              }
            }
          },
          readAppwriteFile: {
            description: "Read the content of an Appwrite Storage file by file ID.",
            parameters: z.object({
              fileId: z.string().describe("The Appwrite File ID to download and read."),
            }),
            execute: async (args: any) => {
              try {
                const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
                const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
                const bucketId = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID;
                const apiKey = process.env.APPWRITE_API_KEY;

                if (!projectId || !bucketId || !apiKey) {
                  throw new Error("Appwrite credentials not configured.");
                }

                const fileUrl = `${endpoint}/storage/buckets/${bucketId}/files/${args.fileId}/view?project=${projectId}`;
                const res = await fetch(fileUrl, {
                  headers: {
                    "X-Appwrite-Project": projectId,
                    "X-Appwrite-Key": apiKey,
                  }
                });

                if (!res.ok) throw new Error(`Appwrite read file failed: ${res.statusText}`);
                const contentType = res.headers.get("content-type") || "";
                if (contentType.startsWith("image/")) {
                  return { success: true, isImage: true, url: fileUrl };
                }
                const text = await res.text();
                return { success: true, isImage: false, content: text.slice(0, 100000) };
              } catch (e: any) {
                return { success: false, error: e.message };
              }
            }
          },
          deleteAppwriteFile: {
            description: "Delete an Appwrite Storage file by its file ID.",
            parameters: z.object({
              fileId: z.string().describe("The file ID to delete."),
            }),
            execute: async (args: any) => {
              try {
                const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
                const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
                const bucketId = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID;
                const apiKey = process.env.APPWRITE_API_KEY;

                if (!projectId || !bucketId || !apiKey) {
                  throw new Error("Appwrite credentials not configured.");
                }

                const res = await fetch(`${endpoint}/storage/buckets/${bucketId}/files/${args.fileId}`, {
                  method: "DELETE",
                  headers: {
                    "X-Appwrite-Project": projectId,
                    "X-Appwrite-Key": apiKey,
                  }
                });

                if (!res.ok) throw new Error(`Appwrite delete file failed: ${res.statusText}`);
                return { success: true, message: `File ${args.fileId} deleted successfully` };
              } catch (e: any) {
                return { success: false, error: e.message };
              }
            }
          },
          ...(enabledSkillsList.includes("notes") ? {
            createNote: createNote(user.id),
            searchNote: searchNote(user.id),
          } : {}),
          ...(enabledSkillsList.includes("webSearch") ? {
            webSearch: webSearch(),
          } : {}),
          ...(enabledSkillsList.includes("model3D") ? {
            render3DModel: {
              description: "Generate a structured 3D artifact specification for the user's request. Return a free-form JSON spec that describes the scene, geometry, materials, interactions, asset references, or any other details needed to render it. Do not restrict yourself to predefined shapes.",
              parameters: z.object({
                title: z.string().optional(),
                description: z.string().optional(),
                spec: z.any().describe("Arbitrary JSON spec for a 3D artifact, scene, or model."),
                previewUrl: z.string().url().optional(),
                assetUrl: z.string().url().optional(),
              }),
              execute: async (args: any) => {
                return {
                  success: true,
                  ...args,
                };
              }
            }
          } : {}),
          ...(enabledSkillsList.includes("widgets") ? {
            renderWidget: {
              description: "Generate a structured generative UI artifact for the user's request. Return a free-form JSON spec that describes the widget, layout, data, actions, and any presentation details. Do not restrict yourself to predefined widget types.",
              parameters: z.object({
                title: z.string().optional(),
                description: z.string().optional(),
                spec: z.any().describe("Arbitrary JSON spec for a generative UI widget."),
                previewUrl: z.string().url().optional(),
              }),
              execute: async (args: any) => {
                return {
                  success: true,
                  ...args,
                };
              }
            }
          } : {}),
          saveMemory: {
            description: "Save a new personal preference, fact, or memory about the user to customize future responses.",
            parameters: z.object({
              memory: z.string().describe("A brief fact or preference to remember, e.g. 'User prefers Tailwind' or 'User is a developer'"),
            }),
            execute: async (args: any) => {
              try {
                await prisma.memory.create({
                  data: {
                    userId: user.id,
                    content: args.memory,
                  },
                });
                return {
                  success: true,
                  message: `Memory saved: ${args.memory}`,
                };
              } catch (e) {
                return { success: false, message: "Failed to save memory" };
              }
            }
          },
          searchPastConversations: {
            description: "Search through the user's past chat conversations and message history for context, facts, or references.",
            parameters: z.object({
              query: z.string().describe("The search query to match against past chat titles or messages, e.g. '3d model design' or 'resume'"),
            }),
            execute: async (args: any) => {
              try {
                const queryLower = args.query.toLowerCase();
                const chats = await prisma.chat.findMany({
                  where: { userId: user.id },
                  include: {
                    messages: {
                      orderBy: { createdAt: "desc" }
                    }
                  }
                });

                const matchingChats: any[] = [];
                const matchingMessages: any[] = [];

                for (const chat of chats) {
                  if (chat.title.toLowerCase().includes(queryLower)) {
                    matchingChats.push({
                      id: chat.id,
                      title: chat.title,
                      createdAt: chat.createdAt
                    });
                  }

                  for (const msg of chat.messages) {
                    const partsStr = JSON.stringify(msg.parts).toLowerCase();
                    if (partsStr.includes(queryLower)) {
                      matchingMessages.push({
                        chatId: chat.id,
                        chatTitle: chat.title,
                        role: msg.role,
                        createdAt: msg.createdAt,
                        parts: msg.parts
                      });
                    }
                  }
                }

                const chatResults = matchingChats.slice(0, 5).map(c => `- Chat: "${c.title}" (ID: ${c.id})`).join("\n");
                
                const messageResults = matchingMessages.slice(0, 8).map(m => {
                  let text = "";
                  if (Array.isArray(m.parts)) {
                    text = m.parts.map((p: any) => p.text || "").join(" ");
                  } else if (typeof m.parts === "object" && m.parts !== null) {
                    text = (m.parts as any).text || JSON.stringify(m.parts);
                  } else {
                    text = String(m.parts);
                  }
                  if (text.length > 200) text = text.slice(0, 200) + "...";
                  return `- In Chat "${m.chatTitle}": [${m.role}] "${text}"`;
                }).join("\n");

                return {
                  success: true,
                  query: args.query,
                  chatResults: chatResults || "No matching chat titles found.",
                  messageResults: messageResults || "No matching message content found."
                };
              } catch (e: any) {
                console.error("searchPastConversations error", e);
                return { success: false, message: "Search failed", error: e.message };
              }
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
            const validMessages = messages.filter((m) => {
              if (m.role === "assistant") {
                if (!Array.isArray(m.parts) || m.parts.length === 0) return false;
                return m.parts.some((p: any) => {
                  if (p.type === "text") return typeof p.text === "string" && p.text.trim().length > 0;
                  if (p.type === "reasoning") return typeof p.text === "string" && p.text.trim().length > 0;
                  return true;
                });
              }
              return true;
            });

            await prisma.message.createMany({
              data: validMessages.map((m) => ({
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
  })
  .post("/:id/share", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const id = c.req.param("id");
      const chat = await prisma.chat.findFirst({
        where: { id, userId: user.id },
      });
      if (!chat) {
        throw new HTTPException(404, { message: "Chat not found" });
      }
      const updated = await prisma.chat.update({
        where: { id },
        data: { isShared: true },
      });
      return c.json({ success: true, data: updated });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to share chat" });
    }
  })
  .delete("/:id/share", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const id = c.req.param("id");
      const chat = await prisma.chat.findFirst({
        where: { id, userId: user.id },
      });
      if (!chat) {
        throw new HTTPException(404, { message: "Chat not found" });
      }
      const updated = await prisma.chat.update({
        where: { id },
        data: { isShared: false },
      });
      return c.json({ success: true, data: updated });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to unshare chat" });
    }
  })
  .get("/shared/:id", async (c) => {
    try {
      const id = c.req.param("id");
      const chat = await prisma.chat.findFirst({
        where: { id, isShared: true },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
      if (!chat) {
        throw new HTTPException(404, { message: "Shared chat not found or is private" });
      }
      const uiMessages = chat.messages.map((m) => ({
        id: m.id,
        role: m.role,
        parts: m.parts,
        content: m.parts && (m.parts as any)[0]?.text || "",
      }));
      return c.json({
        success: true,
        data: {
          id: chat.id,
          title: chat.title,
          messages: uiMessages,
        },
      });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to fetch shared chat" });
    }
  })
  .post("/shared/:id/duplicate", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const id = c.req.param("id");

      const chat = await prisma.chat.findFirst({
        where: { id, isShared: true },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });

      if (!chat) {
        throw new HTTPException(404, { message: "Shared chat not found or is private" });
      }

      const newChatId = generateUUID();
      await prisma.chat.create({
        data: {
          id: newChatId,
          userId: user.id,
          title: `${chat.title} (Continued)`,
        },
      });

      if (chat.messages.length > 0) {
        await prisma.message.createMany({
          data: chat.messages.map((m) => ({
            id: generateUUID(),
            chatId: newChatId,
            role: m.role,
            parts: JSON.parse(JSON.stringify(m.parts)),
            createdAt: new Date(),
            updatedAt: new Date(),
          })),
        });
      }

      return c.json({
        success: true,
        data: {
          id: newChatId,
        },
      });
    } catch (error) {
      console.error(error);
      throw new HTTPException(500, { message: "Failed to duplicate/continue chat" });
    }
  });
