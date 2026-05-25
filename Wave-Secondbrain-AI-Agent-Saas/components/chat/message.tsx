import { UIMessage } from "ai";
import React from "react";
import { Message, MessageContent } from "../ai-elements/message";
import { cn } from "@/lib/utils";
import { Response } from "../ai-elements/response";
// import { useTheme } from "next-themes";
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "../ai-elements/reasoning";
import { ToolTypeEnum } from "@/lib/ai/tools/constant";
import ToolCall from "./tool-call";
import MessageAction from "./message-action";
import { FileIcon } from "lucide-react";

interface Props {
  message: UIMessage;
  isLoading: boolean;
  reload?: () => void;
}

const PreviewMessage = React.memo(({ message, isLoading, reload }: Props) => {
  // const { theme } = useTheme();
  return (
    <Message
      from={message.role}
      key={message.id}
      className={cn("", message.role !== "user" && "!max-w-full")}
    >
      <MessageContent
        className={cn(
          "text-[15.5px] dark:text-white",
          message.role !== "user"
            ? "!w-full !max-w-full !px-1 !pb-0 !bg-transparent !m-0 !min-h-0"
            : "!bg-muted !p-2.5 text-[14.5px] !text-foreground"
        )}
      >
        {/* Render inline image attachments at the top of user messages */}
        {message.role === "user" && message.parts.some((p: any) => p.type === "image") && (
          <div className="flex flex-wrap gap-2 mb-2">
            {message.parts
              .filter((p: any) => p.type === "image")
              .map((p: any, i: number) => {
                const src = p.image?.startsWith("data:")
                  ? p.image
                  : `data:${p.mimeType || "image/jpeg"};base64,${p.image}`;
                return (
                  <div key={i} className="relative group">
                    <img
                      src={src}
                      alt={`Attachment ${i + 1}`}
                      className="max-h-48 max-w-xs rounded-xl object-cover border border-border/30 shadow-sm"
                    />
                    <div className="absolute inset-0 rounded-xl bg-black/0 group-hover:bg-black/10 transition-colors" />
                  </div>
                );
              })}
          </div>
        )}

        {/* Render file attachment pills */}
        {message.role === "user" && message.parts.some((p: any) => p.type === "file") && (
          <div className="flex flex-wrap gap-2 mb-2">
            {message.parts
              .filter((p: any) => p.type === "file")
              .map((p: any, i: number) => (
                <div
                  key={i}
                  className="flex items-center gap-1.5 text-xs bg-primary/10 text-primary px-2.5 py-1 rounded-full font-medium"
                >
                  <FileIcon className="w-3 h-3" />
                  <span className="truncate max-w-[150px]">{p.name || "File"}</span>
                </div>
              ))}
          </div>
        )}

        {message.parts.map((part, i) => {
          switch (part.type) {
            case "text": {
              return (
                <Response
                  key={`${message.id}-${i}`}
                  // shikiTheme={theme === "light" ? "light-plus" : "dracula"}
                >
                  {part.text}
                </Response>
              );
            }
            case "reasoning": {
              return (
                <Reasoning key={`${message.id}-reason-${i}`}>
                  <ReasoningTrigger />
                  <ReasoningContent>{part.text}</ReasoningContent>
                </Reasoning>
              );
            }

            case "image":
              // Already rendered above as preview — skip in parts loop
              return null;

            case "file":
              // Already rendered above as preview — skip in parts loop
              return null;

            case ToolTypeEnum.CreateNote: {
              const { toolCallId, state, output, input, errorText } = part;
              return (
                <ToolCall
                  key={toolCallId}
                  toolCallId={toolCallId}
                  type={part.type}
                  input={input}
                  state={state}
                  output={output}
                  errorText={errorText}
                  isLoading={isLoading}
                />
              );
            }
            case ToolTypeEnum.SearchNote: {
              const { toolCallId, state, output, input, errorText } = part;

              return (
                <ToolCall
                  key={toolCallId}
                  toolCallId={toolCallId}
                  type={part.type}
                  input={input}
                  isLoading={isLoading}
                  state={state}
                  output={output}
                  errorText={errorText}
                />
              );
            }
            case ToolTypeEnum.WebSearch: {
              const { toolCallId, state, output, input, errorText } = part;

              return (
                <ToolCall
                  key={toolCallId}
                  toolCallId={toolCallId}
                  type={part.type}
                  input={input}
                  isLoading={isLoading}
                  state={state}
                  output={output}
                  errorText={errorText}
                />
              );
            }
            case ToolTypeEnum.ExtractWebUrl: {
              const { toolCallId, state, output, input, errorText } = part;
              return (
                <ToolCall
                  key={toolCallId}
                  toolCallId={toolCallId}
                  input={input}
                  type={part.type}
                  isLoading={isLoading}
                  state={state}
                  output={output}
                  errorText={errorText}
                />
              );
            }
            case ToolTypeEnum.Render3DModel:
            case ToolTypeEnum.RenderWidget: {
              const { toolCallId, state, output, input, errorText } = part;
              return (
                <ToolCall
                  key={toolCallId}
                  toolCallId={toolCallId}
                  type={part.type}
                  input={input}
                  isLoading={isLoading}
                  state={state}
                  output={output}
                  errorText={errorText}
                />
              );
            }

            default:
              return null;
          }
        })}

        <MessageAction
          key={`action-${message.id}`}
          message={message}
          isLoading={isLoading}
          reload={reload}
        />
      </MessageContent>
    </Message>
  );
});

PreviewMessage.displayName = "PreviewMessage";
export default PreviewMessage;
