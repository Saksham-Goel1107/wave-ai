/* eslint-disable @typescript-eslint/no-explicit-any */
import { UseChatHelpers } from "@ai-sdk/react";
import { ChatStatus, UIMessage } from "ai";
import React, {
  Dispatch,
  FC,
  SetStateAction,
  useCallback,
  useState,
} from "react";
import {
  PromptInput,
  PromptInputModelSelect,
  PromptInputModelSelectContent,
  PromptInputModelSelectItem,
  PromptInputModelSelectTrigger,
  PromptInputModelSelectValue,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from "../ai-elements/prompt-input";
import { cn } from "@/lib/utils";
import type { ChatModel } from "@/lib/ai/models";
import { useLocalChat } from "@/hooks/use-localchat";
import { ArrowUpIcon, XIcon, Paperclip, Loader2 } from "lucide-react";
import { Button } from "../ui/button";
import { RiSquareFill } from "@remixicon/react";
import { toast } from "sonner";
import useViewState from "@/hooks/use-view-state";

type Props = {
  chatId: string;
  input: string;
  className?: string;
  hasReachedLimit?: boolean;

  setInput: Dispatch<SetStateAction<string>>;
  status: ChatStatus;
  messages: Array<UIMessage>;
  sendMessage: UseChatHelpers<UIMessage>["sendMessage"];
  initialModelId: string;
  modelOptions: ChatModel[];
  disabled?: boolean;
  stop: () => void;
};

const ChatInput: FC<Props> = ({
  chatId,
  input,
  initialModelId,
  status,
  className,
  setInput,
  sendMessage,
  modelOptions,
  disabled,
  hasReachedLimit,
  stop,
}) => {
  const { localModelId, setLocalModelId } = useLocalChat();
  const { setIsChatView } = useViewState();
  const selectedModelId = localModelId || initialModelId;

  const [attachments, setAttachments] = useState<Array<{
    id: string;
    name: string;
    type: "text" | "image";
    content: string;
    mimeType?: string;
  }>>([]);
  const [isUploading, setIsUploading] = useState(false);

  const handleInput = (e: any) => {
    const newValue = e.target.value;
    setInput(newValue);
  };

  const handleSelect = (value: string) => {
    setLocalModelId(value);
  };

  const handleStop = () => {
    stop();
    toast.info("Generation stopped!!");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/parse-file", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data?.success) {
        if (data.text) {
          setAttachments((prev) => [
            ...prev,
            {
              id: Math.random().toString(),
              name: data.name,
              type: "text",
              content: data.text,
              mimeType: data.type,
            },
          ]);
        } else if (data.base64) {
          setAttachments((prev) => [
            ...prev,
            {
              id: Math.random().toString(),
              name: data.name,
              type: "image",
              content: data.base64,
              mimeType: data.type,
            },
          ]);
        }
        toast.success(`Attached "${data.name}"!`);
      } else {
        toast.error(data.message || "Failed to attach file");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to attach file");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const onSubmit = useCallback(() => {
    if (hasReachedLimit) {
      toast.error(
        "You’ve reached your message limit. Please upgrade to continue."
      );
      return;
    }
    if (disabled) return;
    if (!input.trim() && attachments.length === 0) {
      toast.error("Please type in a message or attach a file");
      return;
    }

    if (!chatId) {
      toast.error("Please reload chatId not found");
      return;
    }

    window.history.replaceState({}, "", `/chat/${chatId}`);
    setIsChatView(true);

    if (status === "streaming") {
      toast.error(
        "Please wait for the current response to finish or stop it first!"
      );
      return;
    }

    const textContent = input.trim();
    const textAttachmentSection = attachments
      .filter(att => att.type === "text")
      .map(att => `\n\n[Attached File: ${att.name}]\n${att.content}\n-----------------------------------\n`)
      .join("");

    const textPart = {
      type: "text" as const,
      text: textContent + textAttachmentSection,
    };

    const imageParts = attachments
      .filter(att => att.type === "image")
      .map(att => {
        const base64Data = att.content.split(",")[1] || att.content;
        return {
          type: "image" as const,
          image: base64Data,
          mimeType: att.mimeType || "image/jpeg",
        };
      });

    const allParts = [textPart, ...imageParts];

    sendMessage(
      {
        role: "user",
        parts: allParts,
      },
      {
        body: {
          selectedModelId: selectedModelId,
          selectedToolName: null,
        },
      }
    );
    setInput("");
    setAttachments([]);
  }, [
    input,
    attachments,
    chatId,
    status,
    disabled,
    selectedModelId,
    hasReachedLimit,
    setInput,
    sendMessage,
    setIsChatView,
  ]);

  const isGenerating = status === "streaming" || status === "submitted";
  const placeholder = "Ask, search or create note...";
  return (
    <PromptInput
      className={cn(
        `relative bg-white dark:bg-[#242628] ring-border shadow-md dark:shadow-black/5 !rounded-3xl !divide-y-0 pb-2`,
        className && className
      )}
      onSubmit={onSubmit}
    >
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pt-3 pb-2 border-b border-neutral-100 dark:border-zinc-800">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center gap-2 p-1.5 px-3 border border-zinc-200 dark:border-zinc-850 rounded-full bg-zinc-50/50 dark:bg-zinc-950/20 text-xs text-gray-700 dark:text-gray-300 relative group animate-in slide-in-from-bottom-2 duration-200"
            >
              {att.type === "image" ? (
                <img
                  src={att.content}
                  alt={att.name}
                  className="w-5 h-5 rounded object-cover shrink-0"
                />
              ) : (
                <span className="text-[10px] shrink-0 font-bold bg-primary/10 text-primary p-0.5 px-1.5 rounded">
                  DOC
                </span>
              )}
              <span className="truncate max-w-[120px] font-semibold">{att.name}</span>
              <button
                type="button"
                onClick={() => removeAttachment(att.id)}
                className="p-0.5 rounded-full hover:bg-neutral-250 dark:hover:bg-neutral-800 text-gray-500 hover:text-red-500 cursor-pointer border-0 bg-transparent"
              >
                <XIcon className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="relative">
        <PromptInputTextarea
          placeholder={placeholder}
          rows={2}
          autoFocus
          value={input}
          className="min-h-16 pt-2 overflow-hidden !text-sm"
          onChange={handleInput}
        />
      </div>

      <PromptInputToolbar>
        <PromptInputTools>
          <ModelSelector
            selectedModelId={selectedModelId}
            onSelect={handleSelect}
            modelOptions={modelOptions}
          />
          <div className="flex items-center gap-1 pl-1">
            <input
              type="file"
              id="chat-file-upload"
              className="hidden"
              accept=".txt,.md,.json,.csv,.pdf,image/*"
              onChange={handleFileUpload}
              disabled={isUploading || isGenerating}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/5 cursor-pointer border-0 shrink-0"
              onClick={() => document.getElementById("chat-file-upload")?.click()}
              disabled={isUploading || isGenerating}
              title="Attach File (TXT, PDF, Image)"
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
              ) : (
                <Paperclip className="w-4 h-4" />
              )}
            </Button>
          </div>
        </PromptInputTools>

        {isGenerating ? (
          <StopButton stop={handleStop} />
        ) : (
          <PromptInputSubmit
            status={status}
            disabled={(!input.trim() && attachments.length === 0) || disabled}
            className="absolute right-2 rounded-full bottom-1.5 !text-white"
          >
            <ArrowUpIcon size={25} />
          </PromptInputSubmit>
        )}
      </PromptInputToolbar>
    </PromptInput>
  );
};

function ModelSelector({
  selectedModelId,
  onSelect,
  modelOptions,
}: {
  selectedModelId: string;
  onSelect: (value: string) => void;
  modelOptions: Array<{
    id: string;
    name: string;
  }>;
}) {
  return (
    <>
      <PromptInputModelSelect
        value={selectedModelId}
        onValueChange={(value) => {
          onSelect(value);
        }}
      >
        <PromptInputModelSelectTrigger className="bg-white dark:bg-inherit border">
          <PromptInputModelSelectValue />
        </PromptInputModelSelectTrigger>
        <PromptInputModelSelectContent>
          {modelOptions.map((model) => (
            <PromptInputModelSelectItem key={model.id} value={model.id}>
              {model.name}
            </PromptInputModelSelectItem>
          ))}
        </PromptInputModelSelectContent>
      </PromptInputModelSelect>
    </>
  );
}

function StopButton({ stop }: { stop: () => void }) {
  return (
    <Button
      size="icon"
      className="!bg-muted rounded-full dark:!bg-black border cursor-pointer"
      onClick={stop}
    >
      <RiSquareFill size={14} className="text-black dark:text-white" />
    </Button>
  );
}
export default ChatInput;
