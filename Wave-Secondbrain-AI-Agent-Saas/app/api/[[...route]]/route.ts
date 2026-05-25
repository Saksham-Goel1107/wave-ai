import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { handle } from "hono/vercel";
import { noteRoute } from "./note";
import { getAuthUser } from "@/lib/hono/hono-middlware";
import { chatRoute } from "./chat";
import { subscriptionRoute } from "./subscription";
import { agentRoute } from "./agent";

export const runtime = "nodejs";

const app = new Hono();

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return err.getResponse();
  }
  return c.json({
    error: "internal error",
  });
});

import zlib from "zlib";
import { tavily } from "@tavily/core";

const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

function extractPdfText(arrayBuffer: ArrayBuffer): string {
  try {
    const buffer = Buffer.from(arrayBuffer);
    let text = "";
    
    let pos = 0;
    while (pos < buffer.length) {
      const streamStart = buffer.indexOf("stream", pos);
      if (streamStart === -1) break;
      
      let dataStart = streamStart + 6;
      if (buffer[dataStart] === 13) dataStart++; // \r
      if (buffer[dataStart] === 10) dataStart++; // \n
      
      const streamEnd = buffer.indexOf("endstream", dataStart);
      if (streamEnd === -1) break;
      
      let dataEnd = streamEnd;
      if (buffer[dataEnd - 1] === 10) dataEnd--;
      if (buffer[dataEnd - 1] === 13) dataEnd--;
      
      const streamData = buffer.subarray(dataStart, dataEnd);
      
      const objStart = Math.max(0, streamStart - 1000);
      const headerText = buffer.toString("ascii", objStart, streamStart);
      const isFlate = headerText.includes("/FlateDecode") || headerText.includes("/Flate");
      
      if (isFlate) {
        try {
          const decompressed = zlib.inflateSync(streamData);
          const decompressedStr = decompressed.toString("binary");
          
          const matches = decompressedStr.match(/\(([^)]*)\)/g) || [];
          const content = matches.map(m => {
            const inner = m.slice(1, -1);
            return inner
              .replace(/\\(\d{3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)))
              .replace(/\\(.)/g, "$1");
          }).join(" ");
          
          if (content.trim()) {
            text += content + "\n";
          }
        } catch (err) {
          // Decompression failed
        }
      } else {
        const rawStr = streamData.toString("binary");
        const matches = rawStr.match(/\(([^)]*)\)/g) || [];
        const content = matches.map(m => m.slice(1, -1)).join(" ");
        if (content.trim()) {
          text += content + "\n";
        }
      }
      
      pos = streamEnd + 9;
    }
    
    text = text
      .replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    return text || "PDF binary content (no extractable text found).";
  } catch (error: any) {
    console.error("PDF Parsing error:", error);
    return "Error parsing PDF text: " + error.message;
  }
}

async function scrapeYoutube(url: string): Promise<{ success: boolean; title: string; text: string }> {
  const ytRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = url.match(ytRegex);
  if (!match) {
    throw new Error("Invalid YouTube URL");
  }
  const videoId = match[1];
  
  const ytUrl = `https://www.youtube.com/watch?v=${videoId}&hl=en`;
  const res = await fetch(ytUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    }
  });
  
  if (!res.ok) {
    throw new Error(`Failed to fetch YouTube page: ${res.statusText}`);
  }
  
  const html = await res.text();
  
  let title = "";
  const titleMatch = html.match(/<meta name="title" content="([^"]+)">/) || html.match(/<title>([^<]+)<\/title>/);
  if (titleMatch) {
    title = titleMatch[1].replace(" - YouTube", "");
  } else {
    title = `YouTube Video (${videoId})`;
  }

  let transcript = "";
  try {
    const captionTracksMatch = html.match(/"captionTracks":\s*(\[[^\]]+\])/);
    if (captionTracksMatch) {
      const captionTracks = JSON.parse(captionTracksMatch[1]);
      if (captionTracks && captionTracks.length > 0) {
        let track = captionTracks.find((t: any) => t.languageCode === "en" || t.vssId?.startsWith(".en"));
        if (!track) track = captionTracks[0];
        
        if (track && track.baseUrl) {
          const transcriptRes = await fetch(track.baseUrl);
          if (transcriptRes.ok) {
            const xml = await transcriptRes.text();
            const textMatches = xml.match(/<text[^>]*>([^<]*)<\/text>/g) || [];
            transcript = textMatches.map(m => {
              const content = m.substring(m.indexOf(">") + 1, m.lastIndexOf("</text>"));
              return content
                .replace(/&amp;/g, "&")
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">")
                .replace(/&quot;/g, '"')
                .replace(/&#39;/g, "'")
                .replace(/&lt;br\s*\/&gt;/g, " ");
            }).join(" ");
          }
        }
      }
    }
  } catch (e) {
    console.error("Failed parsing transcript: ", e);
  }

  if (!transcript) {
    const descMatch = html.match(/<meta name="description" content="([^"]+)">/);
    const description = descMatch ? descMatch[1] : "";
    transcript = `No transcript available. Description: ${description}`;
  }

  return {
    success: true,
    title,
    text: transcript
  };
}

async function scrapeGeneralUrl(url: string): Promise<{ success: boolean; title: string; text: string }> {
  try {
    if (process.env.TAVILY_API_KEY) {
      const response = await tvly.extract([url], {
        format: "markdown",
        extractDepth: "basic",
      });
      const res = response?.results?.[0];
      if (res && res.rawContent) {
        return {
          success: true,
          title: res.title || "Scraped URL Content",
          text: res.rawContent,
        };
      }
    }
  } catch (e) {
    console.error("Tavily extraction failed, falling back to direct fetch", e);
  }

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      }
    });
    if (!res.ok) throw new Error(`Fetch failed: ${res.statusText}`);
    const html = await res.text();
    
    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    const title = titleMatch ? titleMatch[1] : "Scraped Page";

    let text = html
      .replace(/<script[^>]*>([\s\S]*?)<\/script>/gi, "")
      .replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (text.length > 50000) {
      text = text.slice(0, 50000) + "...";
    }

    return {
      success: true,
      title,
      text: text || "No text content found on the page.",
    };
  } catch (e: any) {
    throw new Error(`Failed to scrape URL: ${e.message}`);
  }
}

const routes = app
  .basePath("/api")
  .route("/note", noteRoute)
  .route("/chat", chatRoute)
  .route("/subscription", subscriptionRoute)
  .route("/agent", agentRoute)
  .post("/parse-file", async (c) => {
    try {
      const formData = await c.req.formData();
      const file = formData.get("file") as File;
      if (!file) {
        return c.json({ success: false, message: "No file uploaded" }, 400);
      }

      const name = file.name;
      const type = file.type;

      if (name.endsWith(".pdf") || type === "application/pdf") {
        const buffer = await file.arrayBuffer();
        const text = extractPdfText(buffer);
        const base64 = Buffer.from(buffer).toString("base64");
        return c.json({ success: true, text, base64: `data:${type || "application/pdf"};base64,${base64}`, name, type });
      }

      if (type.startsWith("text/") || name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".json") || name.endsWith(".csv")) {
        const text = await file.text();
        const buffer = await file.arrayBuffer();
        const base64 = Buffer.from(buffer).toString("base64");
        return c.json({ success: true, text, base64: `data:${type || "text/plain"};base64,${base64}`, name, type });
      }

      if (type.startsWith("image/")) {
        const buffer = await file.arrayBuffer();
        const base64 = Buffer.from(buffer).toString("base64");
        return c.json({ success: true, base64: `data:${type};base64,${base64}`, name, type });
      }

      const buffer = await file.arrayBuffer();
      const text = new TextDecoder().decode(buffer);
      const base64 = Buffer.from(buffer).toString("base64");
      return c.json({ success: true, text: text.slice(0, 100000), base64: `data:${type || "application/octet-stream"};base64,${base64}`, name, type });
    } catch (e: any) {
      return c.json({ success: false, error: e.message }, 500);
    }
  })
  .post("/scrape-url", async (c) => {
    try {
      const { url } = await c.req.json();
      if (!url) {
        return c.json({ success: false, message: "No URL provided" }, 400);
      }

      const isYoutube = /(?:youtube\.com|youtu\.be)/.test(url);
      let data;
      if (isYoutube) {
        data = await scrapeYoutube(url);
      } else {
        data = await scrapeGeneralUrl(url);
      }

      return c.json({
        success: true,
        title: data.title,
        text: data.text,
        url: url,
        isYoutube
      });
    } catch (e: any) {
      return c.json({ success: false, error: e.message }, 500);
    }
  })
  .post("/upload-appwrite", async (c) => {
    try {
      const formData = await c.req.formData();
      const file = formData.get("file") as File;
      if (!file) {
        return c.json({ success: false, message: "No file uploaded" }, 400);
      }

      const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
      const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
      const bucketId = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID;
      const apiKey = process.env.APPWRITE_API_KEY;

      if (!projectId || !bucketId || !apiKey) {
        return c.json({ success: false, message: "Appwrite is not fully configured on the server." }, 500);
      }

      const { generateUUID } = require("@/lib/utils");
      const fileId = generateUUID();
      const uploadFormData = new FormData();
      uploadFormData.append("fileId", fileId);
      uploadFormData.append("file", file);

      const response = await fetch(`${endpoint}/storage/buckets/${bucketId}/files`, {
        method: "POST",
        headers: {
          "X-Appwrite-Project": projectId,
          "X-Appwrite-Key": apiKey,
        },
        body: uploadFormData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Appwrite upload failed: ${errorText}`);
      }

      const data = await response.json();
      const fileUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/view-appwrite/${fileId}`;

      return c.json({
        success: true,
        fileId: fileId,
        bucketId: bucketId,
        name: file.name,
        type: file.type,
        url: fileUrl,
      });
    } catch (e: any) {
      console.error(e);
      return c.json({ success: false, error: e.message }, 500);
    }
  })
  .get("/view-appwrite/:fileId", async (c) => {
    try {
      const fileId = c.req.param("fileId");
      const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
      const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
      const bucketId = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID;
      const apiKey = process.env.APPWRITE_API_KEY;

      if (!projectId || !bucketId || !apiKey) {
        return c.text("Appwrite is not configured.", 500);
      }

      const response = await fetch(`${endpoint}/storage/buckets/${bucketId}/files/${fileId}/view`, {
        headers: {
          "X-Appwrite-Project": projectId,
          "X-Appwrite-Key": apiKey,
        },
      });

      if (!response.ok) {
        return c.text("Failed to view file", response.status);
      }

      const contentType = response.headers.get("content-type") || "application/octet-stream";
      const buffer = await response.arrayBuffer();

      return new Response(buffer, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    } catch (e: any) {
      return c.text(e.message, 500);
    }
  })
  .delete("/delete-appwrite/:fileId", async (c) => {
    try {
      const fileId = c.req.param("fileId");
      const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://cloud.appwrite.io/v1";
      const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
      const bucketId = process.env.NEXT_PUBLIC_APPWRITE_BUCKET_ID;
      const apiKey = process.env.APPWRITE_API_KEY;

      if (!projectId || !bucketId || !apiKey) {
        return c.json({ success: false, message: "Appwrite is not configured." }, 500);
      }

      const response = await fetch(`${endpoint}/storage/buckets/${bucketId}/files/${fileId}`, {
        method: "DELETE",
        headers: {
          "X-Appwrite-Project": projectId,
          "X-Appwrite-Key": apiKey,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to delete file: ${errorText}`);
      }

      return c.json({ success: true, message: "File deleted successfully from Appwrite" });
    } catch (e: any) {
      return c.json({ success: false, error: e.message }, 500);
    }
  });

routes.get("/", getAuthUser, (c) => {
  return c.json({
    message: "Hello from Wave AI",
  });
});

export type AppType = typeof routes;

export const GET = handle(app);
export const POST = handle(app);
export const PATCH = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
