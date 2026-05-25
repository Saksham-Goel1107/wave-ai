"use client";

import React, { useState, useEffect } from "react";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { 
  RiAddLine, 
  RiHistoryLine, 
  RiShareForwardLine, 
  RiFileCopyLine, 
  RiCheckLine, 
  RiLoader5Fill, 
  RiGlobeLine, 
  RiLockLine 
} from "@remixicon/react";
import { useRouter, usePathname } from "next/navigation";
import { useLocalChat } from "@/hooks/use-localchat";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";

type Props = {
  title?: string;
  showActions?: boolean;
};

const Header = ({ title, showActions = false }: Props) => {
  const router = useRouter();
  const pathname = usePathname();
  const { open, isMobile } = useSidebar();
  const { onToggleHistory } = useLocalChat();

  // Extract chatId from pathname if on a chat page
  const chatId = pathname.startsWith("/chat/") ? pathname.split("/chat/")[1] : null;

  // Share States
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [isShareLoading, setIsShareLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (chatId && popoverOpen) {
      setIsShareLoading(true);
      fetch(`/api/chat/${chatId}`)
        .then((r) => r.json())
        .then((res) => {
          if (res?.success && res?.data) {
            setIsShared(!!res.data.isShared);
          }
        })
        .catch(console.error)
        .finally(() => setIsShareLoading(false));
    }
  }, [chatId, popoverOpen]);

  const handleToggleShare = async () => {
    setIsShareLoading(true);
    try {
      const method = isShared ? "DELETE" : "POST";
      const res = await fetch(`/api/chat/${chatId}/share`, { method });
      const data = await res.json();
      if (data?.success) {
        setIsShared(!isShared);
        const newSharedState = !isShared;
        toast.success(newSharedState ? "Chat is now shared publicly!" : "Chat sharing disabled.");
        if (newSharedState) {
          navigator.clipboard.writeText(`${window.location.origin}/share/${chatId}`);
          setIsCopied(true);
          setTimeout(() => setIsCopied(false), 2000);
        }
      } else {
        toast.error("Failed to update share status.");
      }
    } catch (e) {
      toast.error("An error occurred while updating sharing.");
    } finally {
      setIsShareLoading(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/share/${chatId}`);
    setIsCopied(true);
    toast.success("Public link copied to clipboard!");
    setTimeout(() => setIsCopied(false), 2000);
  };

  const onClick = () => {
    router.push("/chat");
  };

  return (
    <header
      className="fixed top-0 inset-0 z-[9] h-[40px]
      flex items-center px-2 md:px-8 py-1 bg-background/20 backdrop-blur-sm border-b border-border/5"
    >
      {(!open || isMobile) && <SidebarTrigger className="h-10" />}

      {!showActions && title && (
        <div
          className={cn(
            "pt-5",
            open && "w-full !max-w-full lg:p-[10px_0_0_250px]"
          )}
        >
          <h2 className="text-xl lg:text-2xl font-semibold">{title}</h2>
        </div>
      )}

      {showActions && (
        <div
          className={cn(
            "w-full flex items-center justify-between",
            open && "w-full !max-w-full lg:!p-[0_0_0_250px]"
          )}
        >
          <h2 className="truncate max-w-[200px] md:max-w-xs text-sm font-semibold">{title}</h2>
          <div className="flex items-center gap-2">
            {chatId && (
              <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="cursor-pointer !bg-muted/10 flex items-center gap-1.5"
                  >
                    <RiShareForwardLine className="w-4 h-4" />
                    <span className="hidden md:inline">Share</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-80 p-4 drop-shadow-md" align="end">
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold flex items-center gap-1.5">
                        {isShared ? (
                          <RiGlobeLine className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <RiLockLine className="w-4 h-4 text-muted-foreground" />
                        )}
                        Share Conversation
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {isShared 
                          ? "Anyone with this link can view this read-only chat."
                          : "This conversation is currently private to you."
                        }
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-border">
                      <span className="text-xs font-medium">Public link sharing</span>
                      <Button
                        size="sm"
                        variant={isShared ? "default" : "outline"}
                        disabled={isShareLoading}
                        onClick={handleToggleShare}
                        className="cursor-pointer"
                      >
                        {isShareLoading ? (
                          <RiLoader5Fill className="w-3.5 h-3.5 animate-spin" />
                        ) : isShared ? (
                          "Enabled"
                        ) : (
                          "Enable"
                        )}
                      </Button>
                    </div>

                    {isShared && (
                      <div className="space-y-2 pt-2 border-t border-border">
                        <div className="flex items-center gap-2 p-1.5 bg-secondary/50 rounded-lg border border-border">
                          <input
                            type="text"
                            readOnly
                            value={`${window.location.origin}/share/${chatId}`}
                            className="bg-transparent text-[11px] font-mono flex-1 outline-none truncate"
                          />
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6"
                            onClick={handleCopyLink}
                          >
                            {isCopied ? (
                              <RiCheckLine className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <RiFileCopyLine className="w-3.5 h-3.5" />
                            )}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>
            )}

            <Button
              variant="ghost"
              size="sm"
              className="cursor-pointer !bg-muted/10 flex items-center gap-1"
              onClick={onClick}
            >
              <RiAddLine className="w-4 h-4" />
              <span className="hidden md:inline">New Chat</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="cursor-pointer !bg-muted/10 flex items-center gap-1"
              onClick={onToggleHistory}
            >
              <RiHistoryLine className="w-4 h-4" />
              <span className="hidden md:inline">Chat history</span>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;
