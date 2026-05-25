import { Hono } from "hono";
import { getAuthUser } from "@/lib/hono/hono-middlware";
import prisma from "@/lib/prisma";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { HTTPException } from "hono/http-exception";

const configUpdateSchema = z.object({
  nickname: z.string().min(1).optional(),
  customPrompt: z.string().optional(),
  enabledSkills: z.string().optional(),
  temperature: z.number().min(0).max(1).optional(),
  greeting: z.string().optional(),
});

const memorySchema = z.object({
  content: z.string().min(1),
});

export const agentRoute = new Hono()
  .get("/config", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      let config = await prisma.agentConfig.findUnique({
        where: { userId: user.id },
      });
      if (!config) {
        config = await prisma.agentConfig.create({
          data: {
            userId: user.id,
            nickname: "Wave Agent",
            customPrompt: "",
            enabledSkills: "notes,webSearch,model3D,widgets",
            temperature: 0.7,
            greeting: "Hello! I am your AI agent. How can I help you today?",
          },
        });
      }
      return c.json({ success: true, data: config });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to get agent config" });
    }
  })
  .patch("/config", zValidator("json", configUpdateSchema), getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const body = c.req.valid("json");
      const config = await prisma.agentConfig.upsert({
        where: { userId: user.id },
        update: body,
        create: {
          userId: user.id,
          nickname: body.nickname ?? "Wave Agent",
          customPrompt: body.customPrompt ?? "",
          enabledSkills: body.enabledSkills ?? "notes,webSearch,model3D,widgets",
          temperature: body.temperature ?? 0.7,
          greeting: body.greeting ?? "Hello! I am your AI agent. How can I help you today?",
        },
      });
      return c.json({ success: true, data: config });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to update agent config" });
    }
  })
  .get("/memories", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const memories = await prisma.memory.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      });
      return c.json({ success: true, data: memories });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to get memories" });
    }
  })
  .post("/memories", zValidator("json", memorySchema), getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const { content } = c.req.valid("json");
      const memory = await prisma.memory.create({
        data: {
          userId: user.id,
          content,
        },
      });
      return c.json({ success: true, data: memory });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to save memory" });
    }
  })
  .delete("/memories/:id", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const id = c.req.param("id");
      
      const memory = await prisma.memory.findFirst({
        where: { id, userId: user.id },
      });
      if (!memory) {
        throw new HTTPException(404, { message: "Memory not found" });
      }
      
      await prisma.memory.delete({
        where: { id },
      });
      return c.json({ success: true, message: "Memory deleted" });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to delete memory" });
    }
  });
