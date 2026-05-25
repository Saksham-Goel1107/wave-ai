/* eslint-disable @typescript-eslint/no-explicit-any */
import { tool } from "ai";
import { z } from "zod";
import { tavily } from "@tavily/core";

const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });

async function directFetchUrl(url: string) {
  try {
    const headers: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    };

    // If it's a private appwrite storage endpoint, we attach the project and api key headers
    const isAppwrite = url.includes("appwrite");
    if (isAppwrite) {
      const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
      const apiKey = process.env.APPWRITE_API_KEY;
      if (projectId) headers["X-Appwrite-Project"] = projectId;
      if (apiKey) headers["X-Appwrite-Key"] = apiKey;
    }

    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Fetch failed: ${res.statusText}`);
    
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const json = await res.json();
      return { url, content: JSON.stringify(json) };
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
    return { url, content: cleanText.slice(0, 100000) };
  } catch (err: any) {
    return { url, content: `Error fetching URL: ${err.message}` };
  }
}

export const extractWebUrl = () =>
  tool({
    description:
      "Extract content from one or more URLs. Use this to retrieve, summarize, or analyze page content. Returns structured data per page including URL, title, content, and favicon.",
    inputSchema: z.object({
      urls: z.array(z.url().describe("Website url")),
    }),
    execute: async ({ urls }) => {
      const results: any[] = [];
      const cloudUrls: string[] = [];

      for (const url of urls) {
        const isLocalOrAppwrite =
          url.includes("localhost") ||
          url.includes("127.0.0.1") ||
          url.includes("appwrite") ||
          url.includes("view-appwrite");
        if (isLocalOrAppwrite) {
          const direct = await directFetchUrl(url);
          results.push(direct);
        } else {
          cloudUrls.push(url);
        }
      }

      if (cloudUrls.length > 0) {
        try {
          const response = await tvly.extract(cloudUrls, {
            includeFavicon: true,
            includeImages: false,
            topic: "general",
            format: "markdown",
            extractDepth: "basic",
          });
          const tvlyResults = (response?.results || [])?.map((r: any) => ({
            url: r.url,
            content: r.rawContent || "No content extracted",
            favicon: r.favicon || null,
          }));
          results.push(...tvlyResults);
        } catch (error) {
          // Fallback to direct fetch for all cloud URLs if Tavily fails
          for (const url of cloudUrls) {
            const direct = await directFetchUrl(url);
            results.push(direct);
          }
        }
      }

      return {
        success: true,
        urls: urls,
        results: results,
      };
    },
  });
