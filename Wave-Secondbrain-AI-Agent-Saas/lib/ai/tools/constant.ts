import {
  LucideFilePlus,
  LucideGlobe,
  LucideIcon,
  LucideSearch,
  Box,
  LayoutGrid,
} from "lucide-react";

export const ToolNameEnum = {
  CreateNote: "createNote",
  SearchNote: "searchNote",
  WebSearch: "webSearch",
  ExtractWebUrl: "extractWebUrl",
  Render3DModel: "render3DModel",
  RenderWidget: "renderWidget",
} as const;

export type ToolNameType = (typeof ToolNameEnum)[keyof typeof ToolNameEnum];

export const ToolTypeEnum = {
  CreateNote: "tool-createNote",
  SearchNote: "tool-searchNote",
  WebSearch: "tool-webSearch",
  ExtractWebUrl: "tool-extractWebUrl",
  Render3DModel: "tool-render3DModel",
  RenderWidget: "tool-renderWidget",
} as const;

export type ToolType = (typeof ToolTypeEnum)[keyof typeof ToolTypeEnum];

export interface AvailableToolType {
  toolName: ToolNameType;
  type: ToolType;
  name: string;
  description: string;
  icon: LucideIcon;
}

export const AVAILABLE_TOOLS: AvailableToolType[] = [
  {
    toolName: ToolNameEnum.CreateNote,
    type: ToolTypeEnum.CreateNote,
    name: "Create Note",
    description: "Create a new note with a title and content",
    icon: LucideFilePlus,
  },
  {
    toolName: ToolNameEnum.SearchNote,
    type: ToolTypeEnum.SearchNote,
    name: "Search Note",
    description: "Search your saved notes for relevant information",
    icon: LucideSearch,
  },
  {
    toolName: ToolNameEnum.WebSearch,
    type: ToolTypeEnum.WebSearch,
    name: "Web Search",
    description: "Search the web for current information",
    icon: LucideGlobe,
  },
  {
    toolName: ToolNameEnum.Render3DModel,
    type: ToolTypeEnum.Render3DModel,
    name: "Render 3D Model",
    description: "Generate and render interactive 3D model structures",
    icon: Box,
  },
  {
    toolName: ToolNameEnum.RenderWidget,
    type: ToolTypeEnum.RenderWidget,
    name: "Generative UI Widget",
    description: "Render interactive widgets on the screen",
    icon: LayoutGrid,
  },
];
