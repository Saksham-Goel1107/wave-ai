import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { getAuthUser } from "@/lib/hono/hono-middlware";
import prisma from "@/lib/prisma";
import { HTTPException } from "hono/http-exception";

const mcpServerSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["stdio", "sse"]),
  command: z.string().nullable().optional(),
  args: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  env: z.string().nullable().optional(),
});

export const mcpRoute = new Hono()
  .get("/", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const servers = await prisma.mcpServer.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
      });
      return c.json({ success: true, data: servers });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to fetch MCP servers" });
    }
  })
  .post("/create", zValidator("json", mcpServerSchema), getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const body = c.req.valid("json");

      const server = await prisma.mcpServer.create({
        data: {
          userId: user.id,
          name: body.name,
          type: body.type,
          command: body.command,
          args: body.args,
          url: body.url,
          env: body.env,
        },
      });

      return c.json({ success: true, data: server });
    } catch (error) {
      throw new HTTPException(500, { message: "Failed to create MCP server" });
    }
  })
  .delete("/delete/:id", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const id = c.req.param("id");

      const server = await prisma.mcpServer.findFirst({
        where: { id, userId: user.id },
      });

      if (!server) {
        throw new HTTPException(404, { message: "MCP server not found" });
      }

      await prisma.mcpServer.delete({
        where: { id },
      });

      return c.json({ success: true, message: "MCP server deleted" });
    } catch (error) {
      if (error instanceof HTTPException) throw error;
      throw new HTTPException(500, { message: "Failed to delete MCP server" });
    }
  })
  .post("/toggle/:id", getAuthUser, async (c) => {
    try {
      const user = c.get("user");
      const id = c.req.param("id");

      const server = await prisma.mcpServer.findFirst({
        where: { id, userId: user.id },
      });

      if (!server) {
        throw new HTTPException(404, { message: "MCP server not found" });
      }

      const updated = await prisma.mcpServer.update({
        where: { id },
        data: { enabled: !server.enabled },
      });

      return c.json({ success: true, data: updated });
    } catch (error) {
      if (error instanceof HTTPException) throw error;
      throw new HTTPException(500, { message: "Failed to toggle MCP server" });
    }
  });
