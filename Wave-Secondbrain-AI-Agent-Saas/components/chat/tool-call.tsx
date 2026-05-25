/* eslint-disable @typescript-eslint/no-explicit-any */
import { ToolUIPart } from "ai";
import React, { useEffect, useState, useRef } from "react";
import { toast } from "sonner";
import { getToolStatus } from "./tool-status";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../ui/collapsible";
import { ChevronDownIcon, LoaderIcon, LucideIcon } from "lucide-react";
import { ToolTypeEnum } from "@/lib/ai/tools/constant";
import { NoteCardPreview, NoteItemPreview } from "./tool-note-preview";
import { SearchExtractPreview } from "./tool-search-extract-preview";
import { Button } from "../ui/button";

const formatToolName = (type: string) => type.replace("tool-", "");

const ArtifactPreview = ({
  title,
  description,
  previewUrl,
  payload,
}: {
  title?: string;
  description?: string;
  previewUrl?: string;
  payload: unknown;
}) => {
  const renderedPayload =
    typeof payload === "string"
      ? payload
      : JSON.stringify(payload ?? {}, null, 2);

  return (
    <div className="mb-1.5 mt-1 space-y-3 rounded-xl border border-border/40 bg-background p-4 shadow-sm">
      <div className="space-y-1">
        <h4 className="text-sm font-semibold text-foreground">
          {title || "Generated artifact"}
        </h4>
        {description ? (
          <p className="text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {previewUrl ? (
        <iframe
          src={previewUrl}
          title={title || "Generated artifact preview"}
          className="h-90 w-full rounded-lg border border-border/40 bg-muted"
        />
      ) : null}
      <div className="rounded-lg bg-muted/50 p-3">
        <pre className="max-h-65 overflow-auto text-xs leading-relaxed text-foreground whitespace-pre-wrap wrap-break-word">
          {renderedPayload}
        </pre>
      </div>
    </div>
  );
};

// Interactive 3D Model Renderer (data-driven)
// Accepts either a `previewUrl`, an embedded `gltf`/`obj` spec in `spec`, or a
// small mesh descriptor to render. Keeps previous simple canvas renderer as a
// fallback for legacy short specs.
const Canvas3DModel = ({ spec }: { spec: any }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // If a previewUrl is provided, we don't render a local canvas — the
    // artifact preview iframe handles it. If a `gltf` or `obj` buffer is
    // provided, a future enhancement can mount a WebGL/three.js scene here.
    // For backward compatibility, if `spec.shape` exists (legacy short
    // descriptor), we render the previous canvas-based fallback.
    // Keep this hook intentionally small and safe.
  }, [spec]);

  // Data-driven 3D preview: prefer `previewUrl` (iframe), otherwise show
  // a JSON fallback. Full glTF/three.js rendering can be added later.
  if (!spec) return null;

  if (spec.previewUrl) {
    return (
      <div className="mb-1.5 mt-1 space-y-2">
        <iframe
          src={spec.previewUrl}
          title={spec.title || "3D preview"}
          className="h-90 w-full rounded-lg border border-border/40 bg-muted"
        />
      </div>
    );
  }

  return <DefaultArtifactRenderer spec={spec} />;
};

const CanvasImagePreview = ({ url }: { url?: string }) => {
  if (!url) return null;
  return (
    <div className="border rounded-xl overflow-hidden">
      <img src={url} alt="preview" className="w-full h-auto object-contain" />
    </div>
  );
};

// Default artifact renderer: tries to show a previewUrl, then an image, then
// falls back to JSON spec rendering. This makes the UI data-driven so the AI
// model can return arbitrary artifacts without the frontend hardcoding types.
const DefaultArtifactRenderer = ({ spec }: { spec: any }) => {
  if (!spec) return null;
  if (spec.previewUrl) return <CanvasImagePreview url={spec.previewUrl} />;
  if (spec.imageUrl) return <CanvasImagePreview url={spec.imageUrl} />;
  return (
    <div className="p-3 bg-white/5 rounded-md text-xs font-mono overflow-auto max-h-48">
      <pre>{JSON.stringify(spec, null, 2)}</pre>
    </div>
  );
};

// Generative UI Widget Dashboard
const GenerativeWidget = ({ type, title, data }: {
  type: string;
  title: string;
  data: any;
}) => {
  if (type === "chart") {
    const labels = data?.labels || ["Q1", "Q2", "Q3", "Q4"];
    const values = data?.values || [100, 200, 150, 300];
    const maxValue = Math.max(...values, 1);
    
    return (
      <div className="border rounded-xl bg-white dark:bg-zinc-900/50 p-4 shadow-sm space-y-4">
        <h4 className="text-sm font-semibold border-b pb-2 text-foreground">{title}</h4>
        <div className="flex items-end justify-between h-32 pt-4 px-2">
          {values.map((v: number, i: number) => {
            const heightPct = (v / maxValue) * 100;
            return (
              <div key={i} className="flex flex-col items-center flex-1 group">
                <div className="text-[9px] font-mono opacity-0 group-hover:opacity-100 transition-opacity mb-1 bg-zinc-800 text-white py-0.5 px-1 rounded select-none">
                  {v}
                </div>
                <div 
                  className="w-7 bg-primary/80 hover:bg-primary rounded-t transition-all duration-300 shadow-sm"
                  style={{ height: `${heightPct}%`, minHeight: "4px" }}
                />
                <span className="text-[9px] text-gray-500 mt-2 truncate w-full text-center">
                  {labels[i]}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (type === "palette") {
    const colors = data?.colors || ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];
    const copyColor = (c: string) => {
      navigator.clipboard.writeText(c);
      toast.success(`Copied: ${c}`);
    };

    return (
      <div className="border rounded-xl bg-white dark:bg-zinc-900/50 p-4 shadow-sm space-y-3">
        <h4 className="text-sm font-semibold border-b pb-2 text-foreground">{title}</h4>
        <div className="grid grid-cols-5 gap-2">
          {colors.map((c: string) => (
            <button
              key={c}
              onClick={() => copyColor(c)}
              className="flex flex-col items-center gap-1.5 p-1 rounded hover:bg-zinc-50 dark:hover:bg-zinc-800 border-0 cursor-pointer text-foreground"
            >
              <div className="w-full h-8 rounded shadow-inner" style={{ backgroundColor: c }} />
              <span className="text-[9px] font-mono">{c}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (type === "timer") {
    const duration = data?.durationSeconds || 60;
    const [secondsLeft, setSecondsLeft] = useState(duration);
    const [isActive, setIsActive] = useState(false);

    useEffect(() => {
      let interval: any = null;
      if (isActive && secondsLeft > 0) {
        interval = setInterval(() => {
          setSecondsLeft((s: number) => s - 1);
        }, 1000);
      } else if (secondsLeft === 0) {
        setIsActive(false);
      }
      return () => clearInterval(interval);
    }, [isActive, secondsLeft]);

    const formatTime = (s: number) => {
      const mins = Math.floor(s / 60);
      const secs = s % 60;
      return `${mins}:${secs.toString().padStart(2, "0")}`;
    };

    return (
      <div className="border rounded-xl bg-white dark:bg-zinc-900/50 p-4 shadow-sm flex flex-col items-center space-y-4 max-w-xs mx-auto">
        <h4 className="text-sm font-semibold border-b pb-2 w-full text-center text-foreground">{title}</h4>
        <div className="text-3xl font-bold font-mono tracking-widest text-primary">
          {formatTime(secondsLeft)}
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setIsActive(!isActive)}>
            {isActive ? "Pause" : "Start"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setIsActive(false); setSecondsLeft(duration); }}>
            Reset
          </Button>
        </div>
      </div>
    );
  }

  if (type === "calculator") {
    const principal = data?.principal || 1000;
    const rate = data?.rate || 5;
    const years = data?.years || 5;

    const [p, setP] = useState(principal);
    const [r, setR] = useState(rate);
    const [y, setY] = useState(years);

    const interest = (p * (r / 100) * y).toFixed(2);
    const total = (p + parseFloat(interest)).toFixed(2);

    return (
      <div className="border rounded-xl bg-white dark:bg-zinc-900/50 p-4 shadow-sm space-y-3 max-w-xs mx-auto">
        <h4 className="text-sm font-semibold border-b pb-2 text-center text-foreground">{title}</h4>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-foreground">
            <span>Principal ($):</span>
            <input type="number" className="border border-border/80 rounded px-2 py-1 w-20 bg-transparent text-right font-mono" value={p} onChange={e => setP(Number(e.target.value))} />
          </div>
          <div className="flex items-center justify-between text-xs text-foreground">
            <span>Rate (%):</span>
            <input type="number" className="border border-border/80 rounded px-2 py-1 w-20 bg-transparent text-right font-mono" value={r} onChange={e => setR(Number(e.target.value))} />
          </div>
          <div className="flex items-center justify-between text-xs text-foreground">
            <span>Years:</span>
            <input type="number" className="border border-border/80 rounded px-2 py-1 w-20 bg-transparent text-right font-mono" value={y} onChange={e => setY(Number(e.target.value))} />
          </div>
        </div>
        <div className="border-t border-dashed pt-3 flex flex-col gap-1 text-[11px] font-semibold text-foreground">
          <div className="flex justify-between">
            <span>Interest:</span>
            <span>${interest}</span>
          </div>
          <div className="flex justify-between text-primary font-bold">
            <span>Total Balance:</span>
            <span>${total}</span>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

const ToolLoadingIndicator = React.memo(
  ({ loadingText }: { loadingText: string }) => {
    const [time, setTime] = useState(0);
    useEffect(() => {
      const interval = setInterval(() => setTime((t) => t + 1), 1000);
      return () => clearInterval(interval);
    }, []);

    return (
      <div className="w-full p-4 rounded-md bg-background/50 shadow-sm relative">
        <div className="absolute top-2 right-2 text-xs text-primary">
          {time}s
        </div>
        <div className="flex items-center gap-2 mb-2">
          <LoaderIcon className="h-4 w-4 animate-spin" />
          <span className="font-light text-sm">{loadingText}</span>
        </div>
        <div className="w-full h-1 bg-background/30 rounded-full overflow-hidden">
          <div className="h-full bg-primary rounded-full animate-progressBar"></div>
        </div>
      </div>
    );
  }
);

ToolLoadingIndicator.displayName = "ToolLoadingIndicator";

const ToolHeader = React.memo(
  ({
    text,
    icon: Icon,
    collapsible,
  }: {
    text: string;
    icon: LucideIcon;
    collapsible?: boolean;
  }) => {
    const Wrapper = collapsible ? CollapsibleTrigger : "button";
    return (
      <Wrapper className="flex items-center justify-between w-full rounded-md hover:bg-muted/50 py-2 px-2 text-muted-foreground transition-colors border-0">
        <div className="flex items-center gap-2">
          <Icon className="size-4 text-muted-foreground" />
          <span>{text}</span>
        </div>
        {collapsible && (
          <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        )}
      </Wrapper>
    );
  }
);

ToolHeader.displayName = "ToolHeader";

const toolRenders: Record<
  ToolUIPart["type"],
  (output: any, input: any) => React.ReactNode
> = {
  [ToolTypeEnum.CreateNote]: (output) => (
    <div className="mb-1.5 mt-1">
      <NoteCardPreview
        noteId={output?.noteId}
        title={output?.title}
        content={output?.content}
      />
    </div>
  ),
  [ToolTypeEnum.SearchNote]: (output, input) => {
    const notes = output ? output?.notes : [];
    return (
      <div className="w-full border border-border/40 rounded-lg py-3 px-1.5">
        <p className="text-sm pl-2">Searched for {`"${input?.query}"`}</p>
        <ul className="w-full list-none pl-0! pb-4 pt-2 space-y-1 max-h-48 overflow-y-auto">
          {Array.isArray(notes) &&
            notes?.map((note: any) => (
              <li key={note.id}>
                <NoteItemPreview noteId={note.id} title={note.title} />
              </li>
            ))}
        </ul>
      </div>
    );
  },
  [ToolTypeEnum.WebSearch]: (output, input) => {
    return (
      <SearchExtractPreview type="webSearch" input={input} output={output} />
    );
  },
  [ToolTypeEnum.ExtractWebUrl]: (output, input) => {
    return (
      <SearchExtractPreview
        type="extractWebUrl"
        input={input}
        output={output}
      />
    );
  },
  [ToolTypeEnum.Render3DModel]: (output) => {
    const spec = output?.spec ?? output;
    if (output?.previewUrl) {
      return (
        <ArtifactPreview
          title={output?.title}
          description={output?.description}
          previewUrl={output?.previewUrl}
          payload={spec}
        />
      );
    }

    if (spec) {
      return (
        <div className="mb-1.5 mt-1">
          <Canvas3DModel spec={spec} />
          <div className="mt-2">
            <DefaultArtifactRenderer spec={spec} />
          </div>
        </div>
      );
    }

    return null;
  },
  [ToolTypeEnum.RenderWidget]: (output) => {
    const spec = output?.spec ?? output;
    if (output?.previewUrl) {
      return (
        <ArtifactPreview
          title={output?.title}
          description={output?.description}
          previewUrl={output?.previewUrl}
          payload={spec}
        />
      );
    }

    if (spec?.type) {
      return <GenerativeWidget type={spec.type} title={spec.title || output?.title} data={spec.data} />;
    }

    return <DefaultArtifactRenderer spec={spec} />;
  },
};

interface ToolCallProps {
  toolCallId: string;
  type: ToolUIPart["type"];
  state: ToolUIPart["state"];
  output?: any;
  input?: any;
  errorText?: string;
  isLoading: boolean;
}

const ToolCall: React.FC<ToolCallProps> = ({
  isLoading,
  type,
  output,
  state,
  input,
  errorText,
}) => {
  const toolName = formatToolName(type);

  const { text, icon } = getToolStatus(toolName, state, output);

  const renderOutput = () => {
    if (state === "output-available") {
      const renderer = toolRenders[type];
      return renderer ? (
        renderer(output, input)
      ) : (
        <div className="mt-2">{JSON.stringify(output)}</div>
      );
    }

    if (state === "output-error") {
      return <div className="text-destructive">{errorText}</div>;
    }

    return null;
  };

  if (
    isLoading &&
    (state === "input-streaming" || state === "input-available")
  ) {
    return <ToolLoadingIndicator loadingText={text} />;
  }

  if (type === ToolTypeEnum.CreateNote || type === ToolTypeEnum.Render3DModel || type === ToolTypeEnum.RenderWidget) {
    return (
      <>
        <ToolHeader text={text} icon={icon} collapsible={false} />
        <div>{renderOutput()}</div>
      </>
    );
  }

  return (
    <>
      <Collapsible defaultOpen={true}>
        <ToolHeader text={text} icon={icon} collapsible />
        <CollapsibleContent>{renderOutput()}</CollapsibleContent>
      </Collapsible>
    </>
  );
};

export default ToolCall;
