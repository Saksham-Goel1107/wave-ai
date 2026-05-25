"use client";
import React, { useEffect, useRef, useState } from "react";
import { useNote, useUpdateNote } from "@/features/use-note";
import { RiLoader5Fill } from "@remixicon/react";
import { AutosizeTextarea, AutosizeTextAreaRef } from "../ui/autosize-textarea";
import { Button } from "../ui/button";
import { toast } from "sonner";
import { Plus, Globe, Download, Trash2, FileText, Image as ImageIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { Input } from "../ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

interface Attachment {
  name: string;
  data: string; // base64 data URL
  isImage: boolean;
}

const parseAttachments = (text: string) => {
  const attachments: Attachment[] = [];
  const regex = /(?:(!)?\[(.*?)\]\((data:.*?;base64,.*?)\))/g;
  let match;
  
  // Reset regex index
  regex.lastIndex = 0;
  
  while ((match = regex.exec(text)) !== null) {
    const isImage = match[1] === "!";
    const name = match[2];
    const data = match[3];
    attachments.push({ name, data, isImage });
  }
  
  const cleanText = text.replace(regex, "").trim();
  return { cleanText, attachments };
};

const NoteView = ({ noteId }: { noteId: string }) => {
  const [title, setTitle] = useState<string>("");
  const [content, setContent] = useState<string>("");
  const [isUploading, setIsUploading] = useState(false);
  const [urlToScrape, setUrlToScrape] = useState("");
  const [isScraping, setIsScraping] = useState(false);
  const [isUrlPopoverOpen, setIsUrlPopoverOpen] = useState(false);

  const handleUrlScrape = async () => {
    if (!urlToScrape.trim()) return;
    try {
      new URL(urlToScrape.trim());
    } catch (_) {
      toast.error("Please enter a valid URL (including http:// or https://)");
      return;
    }

    setIsScraping(true);
    try {
      const res = await fetch("/api/scrape-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlToScrape.trim() }),
      });
      const data = await res.json();
      if (data?.success) {
        const importedText = `\n\n--- Scraped ${data.isYoutube ? "YouTube Video" : "Link"}: ${data.title} (${data.url}) ---\n${data.text}\n-----------------------------------\n`;
        setContent((prev) => prev + importedText);
        toast.success(`Successfully imported "${data.title}" content!`);
        setUrlToScrape("");
        setIsUrlPopoverOpen(false);
      } else {
        toast.error(data.error || "Failed to scrape URL");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to scrape URL");
    } finally {
      setIsScraping(false);
    }
  };

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const titleTextareaRef = useRef<AutosizeTextAreaRef | null>(null);
  const contentTextareaRef = useRef<AutosizeTextAreaRef | null>(null);

  const { data, isPending: isLoading } = useNote(noteId);
  const { mutate, isPending } = useUpdateNote();

  const note = data?.data;

  useEffect(() => {
    if (note) {
      setTitle(note.title);
      const { cleanText, attachments: parsed } = parseAttachments(note.content);
      setContent(cleanText);
      setAttachments(parsed);
    }
  }, [note]);

  useEffect(() => {
    if (!isLoading) {
      const titleTextAreaEle = titleTextareaRef.current;
      if (titleTextAreaEle) {
        titleTextAreaEle.textArea.style.minHeight = "auto !important";
        titleTextAreaEle.textArea.style.maxHeight = "auto !important";
        titleTextAreaEle.textArea.focus();
      }
    }
  }, [isLoading]);

  const handleUpdate = () => {
    if (!noteId) return;
    let finalContent = content.trim();
    if (attachments.length > 0) {
      const attachmentsSection = attachments
        .map(att => att.isImage ? `![${att.name}](${att.data})` : `[${att.name}](${att.data})`)
        .join("\n\n");
      finalContent = finalContent + "\n\n" + attachmentsSection;
    }
    mutate({
      id: noteId,
      json: {
        title: title,
        content: finalContent,
      },
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload-appwrite", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data?.success) {
        const isImg = data.type.startsWith("image/");
        setAttachments((prev) => [
          ...prev,
          {
            name: data.name,
            data: data.url,
            isImage: isImg,
          },
        ]);
        toast.success(`Successfully imported "${data.name}"!`);
      } else {
        toast.error(data.error || "Failed to upload file");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to upload file");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      contentTextareaRef.current?.textArea.focus();
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center w-full h-[20vh]">
        <RiLoader5Fill className="w-16 h-16 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full p-6 flex flex-col justify-between">
      <div className="flex-1">
        <div className="w-full pl-2 mb-3">
          <div className="border-b">
            <AutosizeTextarea
              ref={titleTextareaRef}
              value={title}
              onKeyDown={handleTitleKeyDown}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Untitled note..."
              className="w-full resize-none !border-none
            outline-none bg-transparent font-bold
            placeholder:text-muted-foreground/40 text-4xl leading-tight
            overflow-hidden !px-0 focus-visible:!ring-0
            focus-visible:!ring-offset-0
            "
            />
          </div>
        </div>

        <div className="w-full pl-2">
          <AutosizeTextarea
            ref={contentTextareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Start writing..."
            className="w-full resize-none !border-none
            outline-none bg-transparent
            placeholder:text-muted-foreground/40 text-base leading-relaxed
             !px-0 focus-visible:!ring-0 focus-visible:!ring-offset-0 !min-h-[60vh]"
          />
        </div>

        {attachments.length > 0 && (
          <div className="mt-6 border-t pt-4">
            <h5 className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">
              Attachments ({attachments.length})
            </h5>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {attachments.map((att, i) => (
                <div
                  key={i}
                  className="group relative border rounded-xl overflow-hidden bg-card hover:shadow-md transition-all duration-200"
                >
                  {att.isImage ? (
                    <div className="aspect-video w-full overflow-hidden bg-muted flex items-center justify-center relative">
                      <img
                        src={att.data}
                        alt={att.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="aspect-video w-full bg-muted/50 flex flex-col items-center justify-center p-3 relative text-center">
                      <FileText className="w-8 h-8 text-muted-foreground mb-1" />
                      <span className="text-[10px] text-muted-foreground font-medium truncate max-w-full px-1">
                        {att.name}
                      </span>
                    </div>
                  )}
                  <div className="p-2 border-t flex items-center justify-between bg-card/50">
                    <span className="text-xs font-medium truncate max-w-[65%] text-foreground" title={att.name}>
                      {att.name}
                    </span>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
                        onClick={() => {
                          const link = document.createElement("a");
                          link.href = att.data;
                          link.download = att.name;
                          document.body.appendChild(link);
                          link.click();
                          document.body.removeChild(link);
                        }}
                        title="Download"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        onClick={async () => {
                          const parts = att.data.split("/");
                          const fileId = parts[parts.length - 1];
                          if (fileId) {
                            try {
                              await fetch(`/api/delete-appwrite/${fileId}`, {
                                method: "DELETE"
                              });
                            } catch (e) {
                              console.error("Failed to delete from Appwrite:", e);
                            }
                          }
                          setAttachments(prev => prev.filter((_, idx) => idx !== i));
                          toast.success(`Removed attachment "${att.name}"`);
                        }}
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="sticky bottom-0 py-3 flex items-center justify-between z-50 bg-background border-t mt-4 px-2">
        <div className="flex items-center gap-2">
          <input
            type="file"
            id="note-file-upload"
            className="hidden"
            accept=".txt,.md,.json,.csv,.pdf,image/*"
            onChange={handleFileUpload}
            disabled={isUploading || isPending}
          />
          <Button
            type="button"
            variant="outline"
            className="rounded-full cursor-pointer h-10 px-4 text-xs font-semibold"
            onClick={() => document.getElementById("note-file-upload")?.click()}
            disabled={isUploading || isPending}
          >
            {isUploading ? (
              <RiLoader5Fill className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <Plus className="w-4 h-4 mr-2" />
            )}
            Import File (RAG)
          </Button>

          <Popover open={isUrlPopoverOpen} onOpenChange={setIsUrlPopoverOpen}>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="rounded-full cursor-pointer h-10 px-4 text-xs font-semibold"
                disabled={isUploading || isPending || isScraping}
              >
                {isScraping ? (
                  <RiLoader5Fill className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Globe className="w-4 h-4 mr-2" />
                )}
                Scrape & Import Link
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl z-50">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-primary" />
                  <h4 className="font-bold text-sm text-gray-900 dark:text-white">
                    Import Web / YouTube Content
                  </h4>
                </div>
                <p className="text-xs text-muted-foreground leading-normal">
                  Scrape any web page content or YouTube video transcript and insert it directly at the end of this note.
                </p>
                <div className="flex gap-2">
                  <Input
                    placeholder="https://..."
                    value={urlToScrape}
                    onChange={(e) => setUrlToScrape(e.target.value)}
                    disabled={isScraping}
                    className="h-9 text-xs flex-1 bg-zinc-50/50 dark:bg-zinc-950/30 border-zinc-200 dark:border-zinc-800"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleUrlScrape();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={isScraping || !urlToScrape.trim()}
                    onClick={handleUrlScrape}
                    className="h-9 text-xs text-white bg-primary hover:bg-primary/95 shrink-0"
                  >
                    Import
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="rounded-full cursor-pointer h-10 px-4 text-xs font-semibold"
                disabled={!noteId}
              >
                <Download className="w-4 h-4 mr-2" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                className="cursor-pointer text-xs"
                onClick={() => window.open(`/api/note/export/${noteId}?format=txt`, "_blank")}
              >
                Text File (.txt)
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer text-xs"
                onClick={() => window.open(`/api/note/export/${noteId}?format=md`, "_blank")}
              >
                Markdown (.md)
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer text-xs"
                onClick={() => window.open(`/api/note/export/${noteId}?format=json`, "_blank")}
              >
                JSON Data (.json)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            onClick={handleUpdate}
            disabled={isPending || isUploading || !noteId || !content}
            className="rounded-full !px-10 !text-sm cursor-pointer disabled:opacity-75 h-10"
            size="default"
          >
            {isPending && <RiLoader5Fill className="!w-4 !h-4 animate-spin mr-2" />}
            Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NoteView;
