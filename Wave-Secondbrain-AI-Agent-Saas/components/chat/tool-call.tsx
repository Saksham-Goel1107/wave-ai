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

// Interactive 3D Model Renderer
const Canvas3DModel = ({ shape, color, wireframe, size, speed }: {
  shape: string;
  color: string;
  wireframe: boolean;
  size: number;
  speed: number;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let angleX = 0;
    let angleY = 0;
    let isDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    let vertices: number[][] = [];
    let faces: number[][] = [];

    const s = 45 * (size || 1);

    if (shape === "cube") {
      vertices = [
        [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1],  [1, -1, 1],  [1, 1, 1],  [-1, 1, 1]
      ].map(v => v.map(c => c * s));

      faces = [
        [0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4],
        [2, 3, 7, 6], [0, 3, 7, 4], [1, 2, 6, 5]
      ];
    } else if (shape === "pyramid" || shape === "cone") {
      vertices = [
        [0, -1.2, 0],
        [-1, 0.8, -1], [1, 0.8, -1], [1, 0.8, 1], [-1, 0.8, 1]
      ].map(v => v.map(c => c * s));

      faces = [
        [1, 2, 3, 4], [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1]
      ];
    } else { // Cylinder / Torus simplified to standard hexagonal prism
      vertices = [
        [-0.5, -1, -0.86], [0.5, -1, -0.86], [1, -1, 0], [0.5, -1, 0.86], [-0.5, -1, 0.86], [-1, -1, 0],
        [-0.5, 1, -0.86], [0.5, 1, -0.86], [1, 1, 0], [0.5, 1, 0.86], [-0.5, 1, 0.86], [-1, 1, 0]
      ].map(v => v.map(c => c * s));

      faces = [
        [0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11],
        [0, 1, 7, 6], [1, 2, 8, 7], [2, 3, 9, 8], [3, 4, 10, 9], [4, 5, 11, 10], [5, 0, 6, 11]
      ];
    }

    const rotateX = (x: number, y: number, z: number, angle: number) => {
      const rad = angle * Math.PI / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      return [x, y * cos - z * sin, y * sin + z * cos];
    };

    const rotateY = (x: number, y: number, z: number, angle: number) => {
      const rad = angle * Math.PI / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      return [x * cos + z * sin, y, -x * sin + z * cos];
    };

    let animationId: number;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Draw grid
      ctx.strokeStyle = "rgba(100, 116, 139, 0.08)";
      ctx.lineWidth = 1;
      for (let i = 0; i < canvas.width; i += 20) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
      }

      if (!isDragging) {
        angleX += 0.4 * (speed || 1);
        angleY += 0.6 * (speed || 1);
      }

      const projected = vertices.map(v => {
        let [x, y, z] = v;
        [x, y, z] = rotateX(x, y, z, angleX);
        [x, y, z] = rotateY(x, y, z, angleY);
        const distance = 300;
        const scale = distance / (distance + z);
        return [
          x * scale + canvas.width / 2,
          y * scale + canvas.height / 2,
          z
        ];
      });

      const sortedFaces = faces.map((face, index) => {
        const avgZ = face.reduce((sum, vIdx) => sum + projected[vIdx][2], 0) / face.length;
        return { face, index, avgZ };
      }).sort((a, b) => b.avgZ - a.avgZ);

      sortedFaces.forEach(({ face }) => {
        ctx.beginPath();
        ctx.moveTo(projected[face[0]][0], projected[face[0]][1]);
        for (let i = 1; i < face.length; i++) {
          ctx.lineTo(projected[face[i]][0], projected[face[i]][1]);
        }
        ctx.closePath();

        if (!wireframe) {
          ctx.fillStyle = `${color || "#3b82f6"}33`;
          ctx.fill();
        }

        ctx.strokeStyle = color || "#3b82f6";
        ctx.lineWidth = wireframe ? 2 : 1;
        ctx.stroke();
      });

      animationId = requestAnimationFrame(render);
    };

    const handleMouseDown = (e: MouseEvent) => {
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - lastMouseX;
      const deltaY = e.clientY - lastMouseY;
      
      angleY += deltaX * 0.5;
      angleX -= deltaY * 0.5;
      
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };

    const handleMouseUp = () => {
      isDragging = false;
    };

    canvas.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);

    render();

    return () => {
      cancelAnimationFrame(animationId);
      canvas.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [shape, color, wireframe, size, speed]);

  return (
    <div className="flex flex-col items-center justify-center p-4 border rounded-xl bg-zinc-50 dark:bg-zinc-950/20 shadow-inner">
      <canvas
        ref={canvasRef}
        width={280}
        height={200}
        className="cursor-grab active:cursor-grabbing max-w-full"
      />
      <div className="text-[10px] text-gray-500 mt-2 flex items-center gap-1 select-none">
        <span className="font-semibold capitalize text-primary">{shape}</span> • Drag to rotate 3D viewport
      </div>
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
          <LoaderIcon className="h-4 2-4 animate-spin" />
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
        <ul className="w-full list-none !pl-0 pb-4 pt-2 space-y-1 max-h-48 overflow-y-auto">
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
    return (
      <div className="mb-1.5 mt-1">
        <Canvas3DModel
          shape={output?.shape || "cube"}
          color={output?.color || "#3b82f6"}
          wireframe={output?.wireframe ?? false}
          size={output?.size || 1}
          speed={output?.speed || 1}
        />
      </div>
    );
  },
  [ToolTypeEnum.RenderWidget]: (output) => {
    return (
      <div className="mb-1.5 mt-1">
        <GenerativeWidget
          type={output?.widgetType || "chart"}
          title={output?.title || "Interactive Panel"}
          data={output?.data || {}}
        />
      </div>
    );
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
