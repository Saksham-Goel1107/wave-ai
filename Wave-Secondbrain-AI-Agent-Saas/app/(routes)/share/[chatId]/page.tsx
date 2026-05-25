import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import Logo from "@/components/logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Response } from "@/components/ai-elements/response";
import { RiRobotLine, RiUserLine } from "@remixicon/react";
import ContinueChatButton from "./continue-button";

import { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SharedChatPage({ params }: { params: Promise<{ chatId: string }> }) {
  const { chatId } = await params;
  
  const chat = await prisma.chat.findFirst({
    where: {
      id: chatId,
      isShared: true,
    },
    include: {
      messages: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!chat) {
    return notFound();
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="border-b bg-card/30 backdrop-blur-md p-4 sticky top-0 z-50 flex items-center justify-between">
        <Logo url="#" />
        <div className="flex items-center gap-3">
          <div className="text-xs bg-primary/10 text-primary px-3 py-1 rounded-full border font-semibold">
            Shared Conversation
          </div>
          <ContinueChatButton chatId={chatId} />
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-4 md:py-8 space-y-6">
        <div className="border-b pb-4">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{chat.title}</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Shared on {new Date(chat.createdAt).toLocaleDateString()}
          </p>
        </div>

        <div className="space-y-6">
          {chat.messages.map((m) => {
            const isUser = m.role === "user";
            let text = "";
            try {
              const parts = m.parts as any;
              if (Array.isArray(parts)) {
                text = parts.map(p => p.type === "text" ? p.text : "").join(" ");
              }
            } catch (e) {
              text = "";
            }

            if (!text.trim() && isUser) return null;

            return (
              <div key={m.id} className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}>
                {!isUser && (
                  <Avatar className="h-8 w-8 rounded-lg border border-primary shrink-0">
                    <AvatarFallback className="rounded-lg bg-primary/10 text-primary">
                      <RiRobotLine className="w-4 h-4" />
                    </AvatarFallback>
                  </Avatar>
                )}
                
                <div className={`max-w-[85%] rounded-2xl p-4 ${
                  isUser 
                    ? "bg-primary text-white" 
                    : "bg-card border border-border"
                }`}>
                  {isUser ? (
                    <p className="text-sm whitespace-pre-wrap">{text}</p>
                  ) : (
                    <div className="prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed">
                      <Response>{text}</Response>
                    </div>
                  )}
                </div>

                {isUser && (
                  <Avatar className="h-8 w-8 rounded-lg border shrink-0">
                    <AvatarFallback className="rounded-lg bg-secondary text-foreground">
                      <RiUserLine className="w-4 h-4" />
                    </AvatarFallback>
                  </Avatar>
                )}
              </div>
            );
          })}
        </div>
      </main>

      <footer className="border-t p-4 text-center text-xs text-muted-foreground bg-card/10">
        Created using <span className="font-semibold text-primary">Wave AI Agent</span>. Build your second brain today.
      </footer>
    </div>
  );
}
