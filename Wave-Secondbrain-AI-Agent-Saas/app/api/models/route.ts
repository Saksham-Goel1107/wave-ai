import { NextResponse } from "next/server";
import { getOpenRouterChatModels } from "@/lib/ai/openrouter-models";

export const runtime = "nodejs";

export async function GET() {
  try {
    const data = await getOpenRouterChatModels();

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error(error, "Failed to fetch OpenRouter models");

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch OpenRouter models",
      },
      { status: 500 },
    );
  }
}